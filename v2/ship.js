/* Ship pages: overview and calendar, cargo deck, lockers, fuel and scooping, treasury, hull and repairs. */
const usedTons=()=>DB.items.reduce((a,x)=>a+(x.deployed?0:(+x.tons||0)),0)+(typeof ammoTons==='function'?ammoTons():0);
const foodTotal=()=>DB.items.filter(x=>x.category==='food').reduce((a,x)=>a+(+x.tons||0),0);
const spareTotal=()=>DB.items.filter(x=>x.category==='repair').reduce((a,x)=>a+(+x.tons||0),0);
const roundT=n=>Math.round((+n||0)*1000)/1000;
const validTons=(n,frac)=>Number.isFinite(n)&&n>0&&(frac?Math.abs(n*10-Math.round(n*10))<1e-7:Number.isInteger(n));
const hullColor=p=>p>50?'linear-gradient(90deg,#1d9e70,#58d39a)':p>25?'linear-gradient(90deg,#b4741f,#ffb84a)':'linear-gradient(90deg,#a3202d,#ff5268)';
const meter=(pct,cls='',style='')=>`<div class="meter ${cls}" style="${style}"><i style="width:${clamp(pct,0,100)}%"></i></div>`;
const missionCard=m=>`<button class="item" data-go-mission="${esc(m.id)}" style="--lc:${PIN[m.status]};text-align:left;width:100%;cursor:pointer"><h4>${esc(m.title)}</h4><div class="meta">${STATUS_LABEL[m.status]} · ${m.priority} priority${m.deadline?' · due '+esc(m.deadline):''}${m.hex!=null?' · '+esc(placeName(m.hex)):''}</div><p>${esc(m.briefing||'')}</p></button>`;
document.addEventListener('click',e=>{const b=e.target.closest('[data-go-mission]');if(b){MISFOCUS=b.dataset.goMission;go('missions')}});

/* overview and calendar */
page('overview','Overview',()=>{indexSystems();const S=DB.set,fp=S.fuelCap?100*DB.fuel/S.fuelCap:0,hp=100*DB.hull/S.hullMax,used=usedTons(),awake=crewAboard(),rate=awake*S.foodRate,y=shipSys(),here=y?y:null,act=DB.missions.filter(m=>m.status==='active'&&(gm()||true));
 view('overview',head('Ship Overview',`${longDate(DB.calendar.day)}, day ${DB.calendar.day} of the campaign. Your ship is at ${esc(placeName(DB.ship))}.`)+`
 <div class="grid">
  <div class="card stat"><small>Fuel reserves</small><strong>${fmt(DB.fuel)} / ${fmt(S.fuelCap)} t</strong>${meter(fp)}<span>${Math.round(fp)}% full</span></div>
  <div class="card stat"><small>Hull integrity${shieldMax()?' and shields':''}</small><strong>${DB.hull} / ${S.hullMax}${shieldMax()?`<span class="shnum"> · Shields ${Math.max(0,+DB.shield||0)} / ${shieldMax()}</span>`:''}</strong>${meter(hp,'hull',`--mc:${hullColor(hp)}`)}${shieldMax()?meter(100*Math.min(+DB.shield||0,shieldMax())/shieldMax(),'shield','--mc:#5fd6e6'):''}<span>${Math.round(hp)}% integrity${shieldMax()?` · shields ${Math.round(100*Math.min(+DB.shield||0,shieldMax())/shieldMax())}%${shieldPowered()?'':' (generator off)'}`:''}</span></div>
  <div class="card stat"><small>Cargo storage</small><strong>${fmt(used)} / ${fmt(S.capacity)} t</strong>${meter(S.capacity?100*used/S.capacity:0)}<span>${fmt(S.capacity-used)} t free</span></div>
  <div class="card stat"><small>Ship treasury</small><strong>${money(DB.credits)}</strong><span>Shared ship funds</span></div>
  <div class="card stat"><small>Food</small><strong>${fmt(foodTotal())} t</strong><span>${rate>0?fmt(foodTotal()/rate)+' weeks for '+awake+' awake crew':'No consumption'}</span></div>
  <div class="card stat"><small>Location</small><strong style="font-size:24px">${esc(placeName(DB.ship))}</strong><span>Hex ${hexCode(DB.ship)} · ${esc(T(DB.ship).name)}${here?' · '+zoneOf(here)+' zone':''}</span><div class="acts"><button data-act="chart">Open on chart</button></div></div>
 </div>
 <h3 style="margin-top:22px">Active missions</h3><div class="list">${act.length?act.map(missionCard).join(''):'<p class="empty">No active missions.</p>'}</div>
 ${ovCalendarHTML()}`)},{acts:{
 chart(){go('chart');chartFocus(DB.ship)},
 ovMon(el){ovMonth+=+el.dataset.d;if(el.dataset.d==='0')ovMonth=0;ovDay=null;render()},
 ovDay(el){const d=+el.dataset.day;ovDay=ovDay===d?null:d;render()},
 ovOpen(el){tlView='camp';tlSel=el.dataset.id;go('timeline')}}});

/* overview calendar: the campaign month with everything from the campaign timeline on it */
let ovMonth=0,ovDay=null;
function campItems(){const v=tlView;tlView='camp';try{return tlItems().items}finally{tlView=v}}
const itemKey=x=>x.src==='trip'&&x.b!=null?x.b-1:x.a;
function ovCalendarHTML(){const today=DB.calendar.day,items=campItems().filter(x=>isFinite(x.a)),cur=new Date(dateOf(today)+'T12:00:00Z');if(!isFinite(cur))return '';
 const m0=new Date(Date.UTC(cur.getUTCFullYear(),cur.getUTCMonth()+ovMonth,1)),y=m0.getUTCFullYear(),mo=m0.getUTCMonth(),days=new Date(Date.UTC(y,mo+1,0)).getUTCDate(),lead=m0.getUTCDay();
 const dayN=k=>dayOfDate(new Date(Date.UTC(y,mo,k)).toISOString().slice(0,10));
 /* journeys and multi-day events are drawn as one bar across the days they cover; everything else sits on its day */
 const lastOf=x=>x.src==='trip'?x.b:x.b-1,span=x=>x.src!=='mission'&&x.b!=null&&lastOf(x)>x.a,spans=items.filter(span),singles=items.filter(x=>!span(x));
 const on=d=>items.filter(x=>span(x)?(d>=x.a&&d<=lastOf(x)):Math.floor(x.a)===d),one=d=>singles.filter(x=>Math.floor(x.a)===d);
 const weeks=[];let wk=[];for(let k=0;k<lead;k++)wk.push(null);for(let k=1;k<=days;k++){wk.push(k);if(wk.length===7){weeks.push(wk);wk=[]}}if(wk.length){while(wk.length<7)wk.push(null);weeks.push(wk)}
 const html=weeks.map(w=>{const ds=w.map(k=>k?dayN(k):null),real=ds.filter(d=>d!=null),w0=Math.min(...real),w1=Math.max(...real);
  const bars=spans.filter(x=>x.a<=w1&&lastOf(x)>=w0).sort((a,b)=>a.a-b.a||b.b-a.b),lanes=[];
  for(const x of bars){const c0=ds.indexOf(Math.max(w0,Math.ceil(x.a))),c1=ds.indexOf(Math.min(w1,lastOf(x)));let l=0;while(lanes[l]&&lanes[l]>=c0)l++;lanes[l]=c1;x._c=[c0,c1,l]}
  const n=lanes.length,last=n+2;
  let h=`<div class="wk" style="grid-template-rows:20px ${n?`repeat(${n},17px) `:''}minmax(30px,1fr)">`;
  w.forEach((k,c)=>{if(!k){h+=`<div class="cd pad" style="grid-column:${c+1};grid-row:1/${last+1}"></div>`;return}const d=ds[c],cnt=on(d).length,cls=['cd',d===today?'today':'',d>today?'future':'',d===ovDay?'pick':''].join(' ');
   h+=`<button type="button" class="${cls}" style="grid-column:${c+1};grid-row:1/${last+1}" data-act="ovDay" data-day="${d}" aria-label="${esc(longDate(d))}${cnt?', '+cnt+' entries':''}"><span class="n">${k}</span></button>`;
   const s1=one(d);if(s1.length)h+=`<div class="cdl" style="grid-column:${c+1};grid-row:${last}">${s1.slice(0,3).map(x=>`<i style="--c:${x.c}" title="${esc(x.title)}">${esc(x.title)}</i>`).join('')}${s1.length>3?`<em>+${s1.length-3} more</em>`:''}</div>`});
  for(const x of bars){const [c0,c1,l]=x._c,st=x.a>=w0,en=lastOf(x)<=w1;h+=`<button type="button" class="cbar${st?' st':''}${en?' en':''}" style="grid-column:${c0+1}/${c1+2};grid-row:${l+2};--c:${x.c}" data-act="ovOpen" data-id="${esc(x.id)}" title="${esc(x.title+' · '+(x.when||''))}">${st?'':'… '}${esc(x.title)}</button>`}
  return h+'</div>'}).join('');
 const pick=ovDay!=null,list=pick?on(ovDay):items.filter(x=>itemKey(x)<=today).sort((a,b)=>itemKey(b)-itemKey(a)).slice(0,8);
 const trackName=t=>(TRACKS.find(r=>r.id===t)||{name:''}).name;
 const rows=list.length?list.map(x=>`<button type="button" class="ovev" data-act="ovOpen" data-id="${esc(x.id)}" style="--c:${x.c}"><b>${esc(x.title)}</b><span>${esc(trackName(x.track))} · ${esc(x.when||shortDate(x.a))}</span></button>`).join(''):`<p class="empty">${pick?'Nothing on this day.':'Nothing on the campaign timeline yet.'}</p>`;
 return `<div class="card ovcal" style="margin-top:22px"><div class="ovhead"><h3>${m0.toLocaleDateString('en-US',{timeZone:'UTC',month:'long',year:'numeric'})}</h3><span class="acts"><button class="btn small alt" data-act="ovMon" data-d="-1" aria-label="Previous month">‹</button><button class="btn small alt" data-act="ovMon" data-d="0" ${ovMonth?'':'disabled'}>Today</button><button class="btn small alt" data-act="ovMon" data-d="1" aria-label="Next month">›</button></span></div>
  <div class="calhead">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(w=>`<div class="wd">${w}</div>`).join('')}</div><div class="calweeks">${html}</div>
  <h4>${pick?esc(longDate(ovDay)):'Most recent'}</h4><div class="ovlist">${rows}</div></div>`}

/* cargo deck */
let cargoSel=null;
function componentShape(tons){const n=Math.max(1,Math.floor(tons));let w=Math.min(10,Math.ceil(Math.sqrt(n))),best=null;
 for(let width=1;width<=Math.min(10,n);width++)if(n%width===0){const h=n/width,sc=Math.abs(width-h);if(!best||sc<best.sc)best={w:width,sc}}
 if(best&&best.sc<=1)w=best.w;return {w,h:Math.ceil(n/w),cells:Array.from({length:n},(_,i)=>({dx:i%w,dy:Math.floor(i/w)}))}}
/* Deck layout. Components go where they were put (pos, rot), or first-fit if they have no
   place yet. Cargo then fills the rest grouped by kind (food, repair parts, trade goods,
   other) and by name, each item in one compact block next to its own kind where it can. */
const CAT_ORDER={food:0,repair:1,loot:2,other:3};
function compShape(it){const s=componentShape(it.tons);return it.rot?{w:s.h,h:s.w,cells:s.cells.map(c=>({dx:c.dy,dy:c.dx}))}:s}
function buildLayout(items,capacity){const cols=10,slots=Math.max(0,Math.ceil(capacity)),rows=Math.ceil(slots/cols),occ=Array(slots).fill(null),pl=[],overflow=[];
 const fits=(sh,x,y)=>{if(x<0||y<0||x+sh.w>cols)return null;const idx=sh.cells.map(c=>(y+c.dy)*cols+x+c.dx);return idx.every(i=>i<slots&&!occ[i])?idx:null};
 const comps=items.filter(i=>i.category==='upgrade'),later=[];
 for(const it of comps){const sh=compShape(it),p=it.pos,idx=p&&fits(sh,+p.x,+p.y);if(idx){idx.forEach(i=>occ[i]=it);pl.push({item:it,x:+p.x,y:+p.y,shape:sh,comp:true})}else later.push(it)}
 for(const it of later){const sh=compShape(it);let done=false;for(let y=0;y<rows&&!done;y++)for(let x=0;x<=cols-sh.w&&!done;x++){const idx=fits(sh,x,y);if(idx){idx.forEach(i=>occ[i]=it);pl.push({item:it,x,y,shape:sh,comp:true});done=true}}if(!done)overflow.push(it.name)}
 const nb=i=>{const x=i%cols,o=[];if(x>0)o.push(i-1);if(x<cols-1&&i+1<slots)o.push(i+1);if(i>=cols)o.push(i-cols);if(i+cols<slots)o.push(i+cols);return o};
 const cargo=items.map((it,k)=>({it,k})).filter(o=>o.it.category!=='upgrade').sort((a,b)=>(CAT_ORDER[a.it.category]??4)-(CAT_ORDER[b.it.category]??4)||String(a.it.name).localeCompare(String(b.it.name))||a.k-b.k).map(o=>o.it);
 const grow=(seed,n,cat)=>{const reg=[seed],inR=new Set(reg),front=new Map();
  const add=j=>{for(const q of nb(j))if(!occ[q]&&!inR.has(q)){let sc=0;for(const z of nb(q))if(inR.has(z))sc+=2;else if(occ[z]&&occ[z].category===cat)sc+=1;front.set(q,sc-q*.001)}};add(seed);
  while(reg.length<n&&front.size){let pick=-1,ps=-1e9;for(const [q,sc] of front)if(sc>ps){ps=sc;pick=q}front.delete(pick);reg.push(pick);inR.add(pick);add(pick)}
  return reg.length===n?reg:null};
 for(const it of cargo){const n=Math.ceil((+it.tons||0)-1e-9);if(n<=0)continue;const free=[];for(let i=0;i<slots;i++)if(!occ[i])free.push(i);if(free.length<n){overflow.push(it.name);continue}
  let best=null,bs=1e9;
  for(const seed of free){const reg=grow(seed,n,it.category);if(!reg)continue;const inR=new Set(reg);let open=0,same=0;
   for(const r of reg)for(const q of nb(r)){if(inR.has(q))continue;if(!occ[q])open++;else if(occ[q].category===it.category)same++}
   const sc=open-1.5*same+seed*.01;if(sc<bs){bs=sc;best=reg}}
  if(!best){best=[];const left=new Set(free);while(best.length<n){const s=[...left][0],part=[s],seen=new Set(part);for(let k=0;k<part.length;k++)for(const q of nb(part[k]))if(left.has(q)&&!seen.has(q)){seen.add(q);part.push(q)}for(const q of part){if(best.length<n)best.push(q);left.delete(q)}}}
  best.forEach((i,k)=>{occ[i]=it;pl.push({item:it,x:i%cols,y:Math.floor(i/cols),shape:{w:1,h:1,cells:[{dx:0,dy:0}]},comp:false,partial:k===n-1&&(+it.tons)%1>1e-9})})}
 return {cols,slots,rows,occ,pl,overflow}}
const canArrange=()=>!DB.locked&&(gm()||DB.perms.arrangeDeck!==false);
let moveId=null;
const validHex=c=>/^#[0-9a-fA-F]{6}$/.test(c||'');
const cColor=it=>validHex(it.color)?it.color:it.category==='upgrade'?'#375c91':'#8a6232';
const cEdge=it=>validHex(it.color)?it.color:it.category==='upgrade'?'#93baf0':'#c79a5e';
const editPerm=it=>can(it.category==='upgrade'?'upgradesEdit':'cargoEdit');
function deckHTML(){const L2=buildLayout(DB.items,DB.set.capacity);let h='';
 const mv=moveId&&DB.items.find(x=>x.id===moveId);
 for(let i=0;i<L2.slots;i++)if(!L2.occ[i])h+=mv?`<button class="slot empty target" style="grid-column:${i%10+1};grid-row:${Math.floor(i/10)+1}" data-act="place" data-i="${i}" aria-label="Move ${esc(mv.name)} here"></button>`:`<div class="slot empty" style="grid-column:${i%10+1};grid-row:${Math.floor(i/10)+1}" aria-hidden="true"></div>`;
 for(const p of L2.pl){const it=p.item,ic=icon(itemIcon(it)),sel=cargoSel===it.id?' sel':'';
  for(const c of p.shape.cells){let st=`grid-column:${p.x+c.dx+1};grid-row:${p.y+c.dy+1}`,inner='';
   if(p.comp){const set=new Set(p.shape.cells.map(t=>t.dx+','+t.dy)),e=(dx,dy)=>!set.has((c.dx+dx)+','+(c.dy+dy));st+=`;--bt:${e(0,-1)?1:0};--br:${e(1,0)?1:0};--bb:${e(0,1)?1:0};--bl:${e(-1,0)?1:0}`}
   else{const f=p.partial?Math.max(.1,(it.tons%1)):1;if(p.partial)st+=`;--f:${f}`;inner=`<span class="ti">${ic}</span>`}
   const act=mv?(it===mv?'data-act="cancelMove"':`data-act="place" data-i="${(p.y+c.dy)*10+p.x+c.dx}"`):`data-act="pick" data-id="${esc(it.id)}"`;
   h+=`<button class="slot ${p.comp?'comp':'cg cat-'+esc(it.category)}${p.partial?' part':''}${sel}${mv&&it===mv?' moving':''}" style="${st}" ${act} title="${esc(it.name)} · ${fmt(it.tons)} t" aria-label="${esc(it.name)}, ${fmt(it.tons)} tons">${inner}</button>`}
  if(p.comp){const full=Math.max(1,Math.floor(p.shape.cells.length/p.shape.w)),big=p.shape.w>=2&&full>=2,mid=p.shape.w>=2;
   h+=`<div class="clabel${sel}${big?' big':mid?' mid':''}" style="grid-column:${p.x+1}/span ${p.shape.w};grid-row:${p.y+1}/span ${full}" aria-hidden="true">${ic}${mid?`<b>${esc(it.name)}</b>`:''}<small>${fmt(it.tons)} t</small></div>`}}
 return {html:`<div class="storage-grid${mv?' placing':''}" style="grid-template-rows:repeat(${L2.rows},var(--slot))">${h}</div>`,overflow:L2.overflow}}
/* metal fuel cylinder: chrome caps, glass, liquid with a moving surface */
function fuelGauge(pct,big){pct=clamp(+pct||0,0,100);const top=34,bot=226,y=bot-(bot-top)*pct/100,low=pct<25,id='g'+Math.random().toString(36).slice(2,7);
 const tick=(f,l)=>{const ty=bot-(bot-top)*f;return `<path d="M106 ${ty}h12" class="gt"/><text x="124" y="${ty+5}" class="gl">${l}</text>`};
 return `<svg class="gauge${big?' big':''}" viewBox="0 0 150 262" role="img" aria-label="Fuel ${Math.round(pct)} percent"><defs>
 <linearGradient id="${id}c" x1="0" x2="1"><stop offset="0" stop-color="#3b464e"/><stop offset=".22" stop-color="#c9d3da"/><stop offset=".38" stop-color="#f4f8fa"/><stop offset=".55" stop-color="#8996a0"/><stop offset=".8" stop-color="#4a565f"/><stop offset="1" stop-color="#a3b0b9"/></linearGradient>
 <linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="${low?'#7a4a0c':'#05626f'}"/><stop offset=".35" stop-color="${low?'#f4b544':'#3fe3f2'}"/><stop offset=".65" stop-color="${low?'#d18a1f':'#18b2c4'}"/><stop offset="1" stop-color="${low?'#5f3606':'#04505b'}"/></linearGradient>
 <linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#0b1a22"/><stop offset=".5" stop-color="#132a35"/><stop offset="1" stop-color="#08141b"/></linearGradient>
 <clipPath id="${id}k"><rect x="20" y="${top}" width="80" height="${bot-top}" rx="6"/></clipPath></defs>
 <rect x="20" y="${top}" width="80" height="${bot-top}" rx="6" fill="url(#${id}g)"/>
 <g clip-path="url(#${id}k)">${pct>0?`<rect x="20" y="${y}" width="80" height="${bot-y+2}" fill="url(#${id}l)"/><ellipse class="wave" cx="60" cy="${y}" rx="40" ry="5" fill="${low?'#ffd58a':'#a6f6ff'}" opacity=".75"/>`:''}
 <rect x="27" y="${top}" width="9" height="${bot-top}" rx="4.5" fill="#fff" opacity=".13"/><rect x="88" y="${top}" width="4" height="${bot-top}" rx="2" fill="#fff" opacity=".07"/></g>
 <rect x="20" y="${top}" width="80" height="${bot-top}" rx="6" fill="none" stroke="#0a0f13" stroke-width="2"/>
 <rect x="40" y="4" width="40" height="12" rx="3" fill="url(#${id}c)"/><rect x="12" y="14" width="96" height="24" rx="6" fill="url(#${id}c)" stroke="#20292f"/>
 <rect x="12" y="222" width="96" height="26" rx="6" fill="url(#${id}c)" stroke="#20292f"/><rect x="30" y="246" width="60" height="10" rx="3" fill="url(#${id}c)"/>
 ${[24,60,96].map(x=>`<circle cx="${x}" cy="26" r="2.4" class="rv"/><circle cx="${x}" cy="235" r="2.4" class="rv"/>`).join('')}
 ${tick(1,'F')}${tick(.75,'¾')}${tick(.5,'½')}${tick(.25,'¼')}${tick(0,'E')}</svg>`}
const segBar=(pct,cls='')=>`<div class="segbar ${cls}"><i style="width:${clamp(+pct||0,0,100)}%"></i></div>`;
function itemEditor(it){const ok=editPerm(it),frac=it.category!=='upgrade'&&!Number.isInteger(+it.tons),d=ok?'':'disabled';
 return `<div id="itemEdForm"><div class="ptitle">Edit item<i class="chev"></i></div><h3>${esc(it.name)}</h3><p class="muted small">${esc(DB.cats[it.category]||it.category)}${ok?'':' · view only'}</p><div class="form">
 <label>Name<input id="eName" maxlength="80" value="${esc(it.name)}" ${d}></label>
 <label>Tons<input id="eTons" type="number" min="${frac?.1:1}" step="${frac?.1:1}" value="${it.tons}" ${d}></label>
 ${it.category!=='upgrade'?`<label class="check"><input type="checkbox" id="eFrac" ${frac?'checked':''} ${d}> Allow tenths of a ton</label>`:''}
 ${it.category==='loot'||it.category==='other'?`<label>Sells as<select id="eGood" ${d}><option value="">${goodByName(it.name)?'Its own name ('+esc(goodByName(it.name))+')':'Not a trade good'}</option>${PRICE_ROWS.map(r=>`<option${it.good===r[0]?' selected':''}>${esc(r[0])}</option>`).join('')}</select></label>`:''}
 <div class="f">Icon<div class="iconpick" role="group" aria-label="Icon">${[{id:'',name:'Automatic, from the name'}].concat(iconChoices()).map(c=>`<button type="button" data-act="pickIcon" data-icon="${esc(c.id)}" aria-pressed="${(it.icon||'')===c.id&&(c.id===''||iconExists(c.id))||(c.id===''&&it.icon&&!iconExists(it.icon))}" title="${esc(c.name)}" ${d}>${icon(c.id||autoIcon(it))}${c.id?'':'<span>Auto</span>'}</button>`).join('')}</div></div>
 <label>Description or function<textarea id="eDesc" maxlength="1000" ${d}>${esc(it.description||'')}</textarea></label></div>
 <div class="acts"><button data-act="saveItem" ${d}>Save item</button><button class="alt" data-act="cancelEdit">Cancel</button></div></div>`}
let cargoEditing=false;
function itemView(it){const ok=editPerm(it),comp=it.category==='upgrade',slots=Math.ceil(+it.tons-1e-9);
 return `<div class="frame selpanel" id="itemEd"><div class="ptitle">Selected item<i class="chev"></i></div>
 <div class="selitem"><span class="selic ${comp?'comp':'cat-'+esc(it.category)}">${icon(itemIcon(it))}</span><div><b>${esc(it.name)}</b><small>${esc(DB.cats[it.category]||it.category)}</small></div></div>
 <dl class="kv tight"><dt>Quantity</dt><dd>${fmt(it.tons)} t</dd><dt>Volume</dt><dd>${slots} slot${slots===1?'':'s'}</dd><dt>Location</dt><dd>${comp?'Installed':'Cargo bay'}</dd>${it.good?`<dt>Sells as</dt><dd>${esc(it.good)}</dd>`:''}</dl>
 ${it.description?`<p class="desc">${esc(it.description)}</p>`:''}
 <div class="acts col">${comp&&canArrange()?`<div class="two"><button class="alt" data-act="moveComp">${icon('move')} Move</button><button class="alt" data-act="rotComp" ${compShape(it).w===compShape(it).h&&componentShape(it.tons).cells.length===compShape(it).w*compShape(it).h?'disabled':''}>${icon('rotate')} Rotate</button></div>`:''}${ok?`<button class="alt" data-act="editItem">${icon('edit')} Edit item</button><button class="danger" data-act="removeItem">${icon('trash')} Remove</button>`:'<p class="muted small">View only. The GM can give permission to change cargo.</p>'}<button class="alt" data-act="closeItem">Close</button></div></div>`}
/* keep every component where it is now, so moving one does not shuffle the others */
function freezeComps(){const L=buildLayout(DB.items,DB.set.capacity);for(const q of L.pl)if(q.comp)q.item.pos={x:q.x,y:q.y}}
page('cargo','Cargo',()=>{const S=DB.set,used=usedTons(),deck=deckHTML(),it=DB.items.find(x=>x.id===cargoSel),addOK=can('cargoEdit')||can('upgradesEdit'),comp=DB.items.filter(x=>x.category==='upgrade').reduce((a,x)=>a+(+x.tons||0),0),free=Math.max(0,S.capacity-used),up=S.capacity?100*used/S.capacity:0,fp=S.fuelCap?100*DB.fuel/S.fuelCap:0;
 if(!it)cargoEditing=false;
 view('cargo',head('Cargo & Storage','Each square is one ton. Installed components keep their shape; cargo fills the rest, and a part-filled square shows how much of the ton is used. Select a square to inspect it.')+`
 <div class="bay">
 <section class="frame deckframe"><div class="plate"><span>Cargo bay / storage</span><i class="stripes" aria-hidden="true"></i><small>Deck 01<br>Bay 01</small></div>
  <div class="deckwell">${deck.html}</div>
  ${moveId?'<p class="movenote">Moving a component: tap where its top-left corner should go, or tap it again to cancel.</p>':''}<div class="legend"><span><i class="lg comp"></i>Ship component</span><span><i class="lg cg"></i>Cargo</span><span><i class="lg food"></i>Food</span><span><i class="lg repair"></i>Repair parts</span><span><i class="lg free"></i>Free</span>${canArrange()?'<button class="btn small alt" data-act="resetDeck">Rearrange components</button>':''}</div>
  ${deck.overflow.length?`<p class="bad">Cannot fit: ${esc(deck.overflow.join(', '))}. Remove cargo or raise capacity in GM Settings.</p>`:''}</section>
 ${it?(cargoEditing?`<div class="frame selpanel">${itemEditor(it)}</div>`:itemView(it)):`<div class="frame selpanel"><div class="ptitle">Selected item<i class="chev"></i></div><p class="muted">Select a square on the deck to see what is stored there.</p></div>`}
 <section class="frame status"><div class="ptitle">Ship status<i class="chev"></i></div>
  <div class="gwrap">${fuelGauge(fp)}<div class="gread"><small>Fuel</small><b>${fmt(DB.fuel)} / ${fmt(S.fuelCap)} t</b><strong>${Math.round(fp)}%</strong></div></div>
  <ul class="caplist"><li>${icon('cargo')}<span>Cargo capacity</span><b>${fmt(S.capacity)} t</b></li><li>${icon('cargo')}<span>Used</span><b>${fmt(used)} t</b></li><li>${icon('cargo')}<span>Available</span><b class="ok">${fmt(free)} t</b></li><li>${icon('gear')}<span>Components</span><b>${fmt(comp)} t</b></li></ul></section>
 </div>
 <div class="frame statbar"><span class="sbi">${icon('cargo')}</span><div><small>Total capacity</small><b>${fmt(S.capacity)} t</b></div><div><small>Used</small><b>${fmt(used)} t</b></div><div><small>Available</small><b class="ok">${fmt(free)} t</b></div><div class="grow"><small>Utilization</small><div class="util">${segBar(up,up>90?'red':'amber')}<b>${Math.round(up)}%</b></div></div></div>
 <h3 style="margin-top:24px">Inventory</h3><div class="scroll"><table><thead><tr><th>Item</th><th>Category</th><th class="n">Tons</th><th></th></tr></thead><tbody>${DB.items.map(x=>`<tr><td>${esc(x.name)}${x.good?` <span class="pill">sells as ${esc(x.good)}</span>`:''}</td><td>${esc(DB.cats[x.category]||x.category)}</td><td class="n">${fmt(x.tons)} t</td><td class="n"><button class="btn small alt" data-act="pick" data-id="${esc(x.id)}">Open</button></td></tr>`).join('')}</tbody></table></div>
 <div class="card" style="margin-top:20px"><h3>Add cargo or a component</h3><div class="row">
  <label class="f grow">Name<input id="aName" maxlength="80" ${addOK?'':'disabled'}></label>
  <label class="f">Category<select id="aCat" data-on="aCat" ${addOK?'':'disabled'}>${Object.entries(DB.cats).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
  <label class="f">Tons<input id="aTons" type="number" min="1" step="1" ${addOK?'':'disabled'}></label>
  <label class="check"><input type="checkbox" id="aFrac" data-on="aFrac" ${addOK?'':'disabled'}> Tenths of a ton</label></div>
  <div class="row"><label class="f grow">Description, optional<input id="aDesc" maxlength="1000" ${addOK?'':'disabled'}></label><button class="btn" data-act="addItem" ${addOK?'':'disabled'}>Add item</button></div>
  ${addOK?'':'<p class="note">You do not have permission to change cargo. The GM can grant it in Permissions.</p>'}</div>
 ${typeof ammoHTML==='function'?`<div class="card amcard" style="margin-top:20px"><h3>Ammunition <span class="muted small">${ammoSub()}</span></h3>${ammoHTML()}</div>`:''}`)},{acts:{
 pick(b){cargoSel=b.dataset.id;cargoEditing=false;moveId=null;render();const e=$('itemEd');if(e)e.scrollIntoView({block:'nearest',behavior:RM.matches?'auto':'smooth'})},
 closeItem(){cargoSel=null;cargoEditing=false;moveId=null;render()},
 pickIcon(b){if(b.disabled)return;b.parentElement.querySelectorAll('[aria-pressed]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))},
 moveComp(){if(!canArrange())return;moveId=cargoSel;render();toast('Tap the square where the top-left corner should go. Tap the component again to cancel.',true,()=>{moveId=null;render()})},
 cancelMove(){moveId=null;hideToast();render()},
 place(b){const it=DB.items.find(x=>x.id===moveId);if(!it||!canArrange())return;const i=+b.dataset.i,x=i%10,y=Math.floor(i/10);freezeComps();const old=it.pos;it.pos={x,y};
  const L=buildLayout(DB.items,DB.set.capacity),pl=L.pl.find(q=>q.item===it);if(!pl||pl.x!==x||pl.y!==y||L.overflow.length){it.pos=old;return toast(L.overflow.length?'Moving it there would leave no room for '+[...new Set(L.overflow)].join(', ')+'.':'It does not fit there. Pick a spot with room for its shape.')}
  moveId=null;hideToast();commit(`Moved ${it.name} on the cargo deck`)},
 rotComp(){const it=DB.items.find(x=>x.id===cargoSel);if(!it||!canArrange())return;freezeComps();const old={rot:it.rot,pos:it.pos};it.rot=!it.rot;
  let L=buildLayout(DB.items,DB.set.capacity),pl=L.pl.find(q=>q.item===it);if(!pl||pl.x!==(old.pos||{}).x||pl.y!==(old.pos||{}).y){delete it.pos;L=buildLayout(DB.items,DB.set.capacity)}
  if(L.overflow.length){it.rot=old.rot;it.pos=old.pos;return toast('There is no room to turn it.')}const q=L.pl.find(z=>z.item===it);it.pos={x:q.x,y:q.y};commit(`Turned ${it.name} on the cargo deck`)},
 async resetDeck(){if(!canArrange())return;if(!await confirmDlg('Rearrange the deck','Let the hub place every ship component again from the top-left, and repack the cargo around them?','Rearrange'))return;DB.items.forEach(x=>{delete x.pos;delete x.rot});commit('Rearranged the cargo deck')},editItem(){cargoEditing=true;render()},cancelEdit(){cargoEditing=false;render()},
 saveItem(){const it=DB.items.find(x=>x.id===cargoSel);if(!it||!editPerm(it))return;const name=$('eName').value.trim(),tons=num('eTons'),frac=it.category!=='upgrade'&&$('eFrac')&&$('eFrac').checked;
  if(!name||!validTons(tons,frac))return toast('Enter a name and a positive tonnage in '+(frac?'tenths.':'whole tons.'));
  const ip=document.querySelector('.iconpick [aria-pressed=true]'),upd={...it,name,tons,icon:ip?ip.dataset.icon:it.icon||'',description:$('eDesc').value.trim(),good:$('eGood')?$('eGood').value:it.good||''};
  const lay=buildLayout(DB.items.map(x=>x===it?upd:x),DB.set.capacity);if(lay.overflow.length)return toast('Not enough space for '+lay.overflow.join(', ')+'.');
  Object.assign(it,upd);cargoEditing=false;commit(`Updated cargo item ${name} (${fmt(tons)} t)`)},
 async removeItem(){const it=DB.items.find(x=>x.id===cargoSel);if(!it||!editPerm(it))return;if(!await confirmDlg('Remove item',`Remove ${it.name} (${fmt(it.tons)} t) from the ship?`,'Remove',true))return;DB.items=DB.items.filter(x=>x!==it);cargoSel=null;commit('Removed cargo item '+it.name)},
 aCat(){const up=$('aCat').value==='upgrade';$('aFrac').checked=up?false:$('aFrac').checked;$('aFrac').disabled=up;ACTS.cargo.aFrac()},
 aFrac(){const f=$('aFrac').checked;$('aTons').step=f?'0.1':'1';$('aTons').min=f?'0.1':'1'},
 addItem(){const cat=$('aCat').value;if(!can(cat==='upgrade'?'upgradesEdit':'cargoEdit'))return toast('You do not have permission to add that category.');const name=$('aName').value.trim(),tons=num('aTons'),frac=cat!=='upgrade'&&$('aFrac').checked;
  if(!name||!validTons(tons,frac))return toast('Enter a name and a tonnage in '+(frac?'tenths.':'whole tons.'));
  const it={id:uid(),name,category:cat,tons,description:$('aDesc').value.trim()};if(buildLayout([...DB.items,it],DB.set.capacity).overflow.length)return toast('Not enough room for '+name+'.');
  DB.items.push(it);commit(`Added ${name} (${fmt(tons)} t, ${DB.cats[cat]||cat})`)}}});

/* lockers and personal credits: personal ones live on the Crew page, the communal locker on Quartermaster.
   The same card and actions serve both pages; "pre" keeps their input ids apart. */
let lockerOwner=null;
const lockerNames=()=>DB.players.map((p,i)=>({id:String(i),name:p.name||p.player||'Character '+(i+1)})).concat([{id:'communal',name:'Communal'}]);
const lockerName=id=>(lockerNames().find(x=>x.id===id)||{}).name||id;
const lockerCanEdit=id=>!DB.locked&&(gm()||id==='communal'||id===String(DB.me));
const personalOwner=()=>{if(lockerOwner!=null&&DB.players[+lockerOwner])return lockerOwner;return !gm()&&DB.players[DB.me]?String(DB.me):'0'};
function lockerCardHTML(owner,pre){const list=DB.lockers.filter(x=>x.owner===owner),ok=lockerCanEdit(owner),d=ok?'':'disabled',o=`data-owner="${owner}" data-pre="${pre}"`;
 return `<div class="card"><h3>${esc(lockerName(owner))} ${owner==='communal'?'storage':'locker'}</h3><p class="muted small">${ok?'You can add, edit, remove and transfer items here.':'View only. The owner or GM can change this locker.'}</p>
 <div class="scroll"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">kg each</th><th></th></tr></thead><tbody>${list.length?list.map(x=>`<tr><td><b>${esc(x.name)}</b>${x.notes?`<br><span class="muted small">${esc(x.notes)}</span>`:''}</td><td class="n">${x.qty}</td><td class="n">${fmt(x.weight)}</td><td class="n"><button class="btn small alt" data-act="lkEdit" data-id="${x.id}" ${d}>Edit</button> <button class="btn small alt" data-act="lkMove" data-id="${x.id}" ${d}>Transfer</button>${r20On()?` <button class="btn small alt" data-act="lkSheet" data-id="${x.id}" ${d} title="Add it to a Roll20 character sheet and take it out of the locker">Send to sheet</button>`:''} <button class="btn small danger" data-act="lkDel" data-id="${x.id}" ${d}>Remove</button></td></tr>`).join(''):'<tr><td colspan="4" class="empty">Empty</td></tr>'}</tbody></table></div>
 <p class="small muted" style="margin-top:8px">Stored weight ${fmt(list.reduce((a,x)=>a+x.qty*x.weight,0))} kg</p>
 <div class="row"><label class="f grow">Item<input id="${pre}lName" maxlength="160" list="${pre}ammoNames" ${d}><datalist id="${pre}ammoNames">${[...new Set(DB.lockers.map(x=>x.sheet&&x.sheet.item&&x.sheet.item.ammo).filter(Boolean))].map(a=>`<option value="${esc(a)}">`).join('')}</datalist></label><label class="f">Qty<input id="${pre}lQty" type="number" min="1" step="1" value="1" ${d}></label><label class="f">kg each<input id="${pre}lW" type="number" min="0" step="0.01" value="0" ${d}></label></div>
 <div class="row"><label class="f grow">Notes<input id="${pre}lNotes" maxlength="500" ${d}></label><button class="btn" data-act="lkAdd" ${o} ${d}>Add item</button></div></div>`}
function creditCardHTML(i,pre){const P=DB.players[i],ok=lockerCanEdit(String(i)),d=ok?'':'disabled';if(!P)return '';
 const ch=typeof cbGet==='function'&&cbGet(P.id),inc=ch&&ch.sh&&typeof incDue==='function'?(incFix(ch.sh,ch),{wk:incWeekly(ch.sh),due:incDue(ch.sh)}):null;
 return `<div class="card"><h3>Personal credits</h3><div class="big">${money(P.credits)}</div>${inc?`<div class="incbox"><span><small class="muted">Passive income</small><b>${money(inc.wk)}</b><small class="muted">a week</small></span><span><small class="muted">Waiting to be paid out</small><b>${money(inc.due.net)}</b><small class="muted">${inc.due.w} week${inc.due.w===1?'':'s'}</small></span><button class="btn small alt" data-act="lkGoPay">Pay page</button></div>`:''}<p class="muted small">Separate from ship funds. Military pay and payouts land here.${r20On()?" Changes are sent to the Roll20 sheet's Cash on Hand.":""}</p><div class="row"><label class="f">Amount<input id="${pre}pcAmt" type="number" min="1" step="1" value="100" ${d}></label><button class="btn alt" data-act="lkSpend" data-owner="${i}" data-pre="${pre}" ${d}>Spend</button><button class="btn" data-act="lkReceive" data-owner="${i}" data-pre="${pre}" ${d}>Receive</button></div></div>`}
/* jump links between the Crew page and Quartermaster */
function toQuartermaster(part){COMBO_JUMP.v=part;go('stores')}
function toPersonal(){go('crewstats');setTimeout(()=>{const el=$('crewPersonal');if(el){el.open=true;el.scrollIntoView({block:'start'})}},300)}
function personalHTML(){const owner=personalOwner(),i=+owner;
 return `<div class="pills" style="margin-bottom:12px">${DB.players.map((p,k)=>`<button class="btn ${String(k)===owner?'':'alt'} small" data-act="lkTab" data-id="${k}">${esc(p.name||p.player)}</button>`).join('')}</div>
 <div class="grid2">${lockerCardHTML(owner,'c')}<div>${creditCardHTML(i,'c')}<div class="card"><h3>Ship stores</h3><p class="muted small">The ship's money and the shared locker are on the Quartermaster page.</p><div class="acts"><button class="btn alt" data-act="lkGoTreasury">Ship treasury · ${money(DB.credits)}</button><button class="btn alt" data-act="lkGoCommunal">Communal locker</button></div></div></div></div>`}
const LOCKER_ACTS={
 lkTab(b){lockerOwner=b.dataset.id;render()},
 lkGoPay(){go('pay')},
 lkGoTreasury(){toQuartermaster('treasury')},lkGoCommunal(){toQuartermaster('lockers')},lkGoPersonal(){toPersonal()},
 lkAdd(b){const owner=b.dataset.owner,pre=b.dataset.pre;if(!lockerCanEdit(owner))return;const name=$(pre+'lName').value.trim(),qty=num(pre+'lQty'),w=num(pre+'lW');if(!name||!posInt(qty)||w<0)return toast('Enter a name, a whole quantity and a weight of zero or more.');lockerAdd({id:uid(),owner,name,qty,weight:w,notes:$(pre+'lNotes').value.trim()});commit(`Stored ${qty} × ${name} in ${lockerName(owner)}'s locker`)},
 async lkEdit(b){const x=DB.lockers.find(y=>y.id===b.dataset.id);if(!x||!lockerCanEdit(x.owner))return;
  const r=await dialog('Edit stored item',`<div class="form"><label>Item<input id="dN" value="${esc(x.name)}"></label><div class="two"><label>Quantity<input id="dQ" type="number" min="1" step="1" value="${x.qty}"></label><label>kg each<input id="dW" type="number" min="0" step="0.01" value="${x.weight}"></label></div><label>Notes<textarea id="dT">${esc(x.notes||'')}</textarea></label></div>`,[{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>({n:$('dN').value.trim(),q:num('dQ'),w:num('dW'),t:$('dT').value.trim()})}]);
  if(!r)return;if(!r.n||!posInt(r.q)||r.w<0)return toast('Enter a name, a whole quantity and a weight of zero or more.');Object.assign(x,{name:r.n,qty:r.q,weight:r.w,notes:r.t});commit('Edited locker item '+r.n)},
 async lkMove(b){const x=DB.lockers.find(y=>y.id===b.dataset.id);if(!x||!lockerCanEdit(x.owner))return;const opts=lockerNames().filter(o=>o.id!==x.owner);
  const r=await dialog('Transfer '+x.name,`<div class="form"><label>To<select id="dTo">${opts.map(o=>`<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select></label><label>Quantity, up to ${x.qty}<input id="dQ" type="number" min="1" max="${x.qty}" step="1" value="${x.qty}"></label></div>`,[{label:'Cancel',cls:'alt',value:null},{label:'Transfer',value:()=>({to:$('dTo').value,q:num('dQ')})}]);
  if(!r)return;if(!posInt(r.q)||r.q>x.qty)return toast('Enter a whole quantity no larger than '+x.qty+'.');
  const same=DB.lockers.find(y=>y.owner===r.to&&y.name===x.name&&y.weight===x.weight);if(same)same.qty+=r.q;else DB.lockers.push({...x,id:uid(),owner:r.to,qty:r.q});x.qty-=r.q;if(!x.qty)DB.lockers=DB.lockers.filter(y=>y!==x);
  commit(`Transferred ${r.q} × ${x.name} from ${lockerName(x.owner)} to ${lockerName(r.to)}`)},
 async lkDel(b){const x=DB.lockers.find(y=>y.id===b.dataset.id);if(!x||!lockerCanEdit(x.owner))return;if(!await confirmDlg('Remove item',`Remove ${x.qty} × ${x.name}? This does not add it to Roll20.`,'Remove',true))return;DB.lockers=DB.lockers.filter(y=>y!==x);commit(`Removed ${x.qty} × ${x.name} from ${lockerName(x.owner)}'s locker`)},
 lkSheet(b){const x=DB.lockers.find(y=>y.id===b.dataset.id);if(x&&lockerCanEdit(x.owner))lockerToSheet(x)},
 lkSpend(b){LOCKER_ACTS.lkCredit(b,-1)},lkReceive(b){LOCKER_ACTS.lkCredit(b,1)},
 lkCredit(b,sign){const P=DB.players[+b.dataset.owner];if(!P||!lockerCanEdit(b.dataset.owner))return;const a=num(b.dataset.pre+'pcAmt');if(!posInt(a))return toast('Enter a positive whole number of credits.');if(sign<0&&a>P.credits)return toast(P.player+' only has '+money(P.credits)+'.');P.credits+=sign*a;commit(`${P.player} ${sign>0?'received':'spent'} ${money(a)} personal credits`)}};
page('lockers','Communal locker',()=>{
 view('lockers',head('Communal Locker','Shared equipment stored aboard ship, not gear carried in Roll20. Weights are for reference and do not use cargo space.',`<button class="btn alt" data-act="lkGoPersonal">Personal lockers and credits</button>`)+`<div class="grid2">${lockerCardHTML('communal','q')}</div>`)},{acts:LOCKER_ACTS});

/* fuel, purchase and scooping (house rules, November 5) */
const SCOOP_DM={safe:2,normal:0,dangerous:-2};
const SCOOP_TABLE=[[6,25,0,''],[4,20,0,''],[2,15,0,''],[0,10,0,''],[-1,7.5,0,''],[-3,5,1,''],[-5,2.5,2,''],[-99,0,0,'crit']];
const scoopResult=e=>SCOOP_TABLE.find(r=>e>=r[0]);
const scoopRulesHTML=`<details class="more"><summary>Scooping rules</summary><p class="small">Pilot 8+, 1D6 hours per attempt. Safe +2, Normal 0, Dangerous −2. Each further attempt in the same session takes a cumulative −2 (second −2, third −4, fourth −6, fifth −8). Refined fuel goes straight into the tanks; anything over capacity is lost.</p>
 <table><thead><tr><th>Effect</th><th class="n">Fuel</th><th>Consequence</th></tr></thead><tbody><tr><td>+6 or more</td><td class="n">25 t</td><td>None</td></tr><tr><td>+4 to +5</td><td class="n">20 t</td><td>None</td></tr><tr><td>+2 to +3</td><td class="n">15 t</td><td>None</td></tr><tr><td>0 to +1</td><td class="n">10 t</td><td>None</td></tr><tr><td>−1</td><td class="n">7.5 t</td><td>None</td></tr><tr><td>−2 to −3</td><td class="n">5 t</td><td>1D6 Hull damage</td></tr><tr><td>−4 to −5</td><td class="n">2.5 t</td><td>2D6 Hull damage</td></tr><tr><td>−6 or less</td><td class="n">0 t</td><td>Critical hit; forced withdrawal</td></tr></tbody></table></details>`;
page('fuel','Fuel',()=>{const S=DB.set,cap=S.fuelCap,pct=cap?100*DB.fuel/cap:0,miss=Math.max(0,cap-DB.fuel),cost=Math.round(miss*S.fuelPrice),y=shipSys(),sc=DB.scoop,cond=y&&y.gas?(y.scoop||'normal'):'',same=sc.hex===DB.ship&&sc.attempts>0,att=same?sc.attempts:0,canScoop=can('scoopFuel')&&!(same&&sc.ended);
 view('fuel',head('Fuel',`Fuel sits in dedicated tanks, not cargo space. Each jump uses ${fmt(jumpBase())} t to start plus ${fmt(S.jumpFuel)} t per parsec, and cryopods use ${fmt(S.cryoFuel)} t per sleeper per week.`)+`
 <div class="grid2"><div class="card"><h3>Fuel tank</h3><div class="flex">${fuelGauge(pct,true)}
 <div style="flex:1 1 200px"><div class="big">${fmt(DB.fuel)} t</div><p class="muted">of ${fmt(cap)} t · ${Math.round(pct)}% full</p>
 <div class="row"><label class="f">Set fuel (t)<input id="fSet" type="number" min="0" max="${cap}" step="0.5" value="${fmt(DB.fuel)}" ${can('suppliesEdit')?'':'disabled'}></label><button class="btn alt" data-act="setFuel" ${can('suppliesEdit')?'':'disabled'}>Set fuel</button></div>
 <h4>Buy fuel</h4><p class="small">${fmt(miss)} t needed × ${money(S.fuelPrice)} per ton = <b>${money(cost)}</b>. Treasury holds ${money(DB.credits)}.</p>
 <button class="btn" data-act="buy" ${can('refuelShip')&&miss&&cost<=DB.credits?'':'disabled'}>Fill tank for ${money(cost)}</button></div></div></div>
 <div class="card"><h3>Fuel scooping</h3>
 <p>${y?(y.gas?`${esc(y.name)} has a gas giant with <b>${esc(cond)}</b> scooping conditions (DM ${SCOOP_DM[cond]>=0?'+':''}${SCOOP_DM[cond]}).`:`${esc(y.name)} has no gas giant on record.`):'Your ship is in deep space, with no gas giant.'}</p>
 <div class="row"><label class="f">Conditions<select id="scW" ${canScoop?'':'disabled'}>${Object.keys(SCOOP_DM).map(k=>`<option value="${k}" ${k===(same?sc.world:cond||'normal')?'selected':''}>${k[0].toUpperCase()+k.slice(1)} (${SCOOP_DM[k]>=0?'+':''}${SCOOP_DM[k]} DM)</option>`).join('')}</select></label></div>${pickHTML('scoop',!canScoop)}
 <p style="margin-top:10px">${same&&sc.ended?'<b class="bad">Forced withdrawal.</b> End the session before scooping again.':`Attempt ${att+1} · repeat penalty ${-2*att} DM`} · collected ${fmt(same?sc.fuel:0)} t over ${same?sc.hours:0} hours</p>
 <div class="acts"><button data-act="scoop" ${canScoop&&(y&&y.gas)?'':'disabled'}>Roll scooping attempt</button><button class="alt" data-act="endScoop" ${same&&can('scoopFuel')?'':'disabled'}>End session</button></div>
 ${same?`<div class="list" style="margin-top:12px">${sc.events.slice().reverse().map(x=>`<div class="item" style="--lc:${x.crit?'#ff4a55':x.damage?'#ffb84a':x.added?'#5fd6e6':'#33495a'}"><div class="meta">Attempt ${x.attempt} · 2D6 ${x.roll} ${x.dm>=0?'+':'−'} ${Math.abs(x.dm)} DM = ${x.total} · Effect ${x.effect>=0?'+':''}${x.effect} · ${x.hours} h</div>${x.yield?`${fmt(x.added)} t into the tanks${x.lost?` (${fmt(x.lost)} t over capacity, lost)`:''}`:'No fuel collected'}${x.damage?` · <b class="warn">${x.damage} Hull damage</b>`:''}${x.crit?' · <b class="bad">Critical hit; forced withdrawal.</b> Resolve the critical hit on Hull & Repairs.':''}${x.enc?' · <b class="bad">Sensor contact!</b>':''}</div>`).join('')}</div>`:''}
 ${scoopRulesHTML}${can('scoopFuel')?'':'<p class="note">The GM, or a player with permission, rolls scooping.</p>'}</div></div>`)},{acts:{
 setFuel(){if(!can('suppliesEdit'))return;const n=num('fSet');if(!(n>=0)||n>DB.set.fuelCap||Math.abs(n*2-Math.round(n*2))>1e-9)return toast('Fuel must be from 0 to '+DB.set.fuelCap+' t, in half tons.');DB.fuel=n;commit('Set fuel to '+fmt(n)+' t')},
 async buy(){if(!can('refuelShip'))return;const miss=Math.max(0,DB.set.fuelCap-DB.fuel),cost=Math.round(miss*DB.set.fuelPrice);if(!miss||cost>DB.credits)return;if(!await confirmDlg('Buy fuel',`Buy ${fmt(miss)} t of fuel for ${money(cost)} from the ship treasury?`,'Buy fuel'))return;DB.fuel+=miss;DB.credits-=cost;commit(`Bought ${fmt(miss)} t of fuel for ${money(cost)}`)},
 async scoop(){if(!can('scoopFuel'))return;const y=shipSys();if(!y||!y.gas)return toast('There is no gas giant here.');const w=$('scW').value,G=await pickCheck('scoop');if(!G)return;const pilot=G.dm;
  const sc=DB.scoop;if(sc.hex!==DB.ship||sc.ended||!sc.attempts)Object.assign(sc,{hex:DB.ship,world:w,attempts:0,fuel:0,hours:0,events:[],ended:false});
  const d=()=>1+((Math.random()*6)|0),roll=d()+d(),dm=pilot+SCOOP_DM[w]-2*sc.attempts,total=roll+dm,effect=total-8,res=scoopResult(effect),hours=d();
  const yld=res[1],space=Math.max(0,DB.set.fuelCap-DB.fuel),added=Math.min(yld,space),lost=Math.max(0,yld-added);let damage=0;for(let k=0;k<res[2];k++)damage+=d();const crit=res[3]==='crit';
  DB.fuel=Math.round((DB.fuel+added)*100)/100;if(damage)DB.hull=Math.max(0,DB.hull-damage);sc.attempts++;sc.fuel+=added;sc.hours+=hours;if(crit)sc.ended=true;
  const enc=encCheck('space','Fuel scooping',encPct('encScoop'));sc.events.push({attempt:sc.attempts,roll,dm,total,effect,yield:yld,added,lost,hours,damage,crit,enc:!!enc});
  commit(`Scooping attempt ${sc.attempts} at ${y.name} (${G.desc}): 2D6 ${roll}, Effect ${effect>=0?'+':''}${effect}, ${fmt(added)} t collected${lost?' ('+fmt(lost)+' t lost)':''}${damage?', '+damage+' Hull damage':''}${crit?', critical hit and forced withdrawal':''}`)},
 async endScoop(){if(!await confirmDlg('End scooping session','This resets the repeat-attempt penalty.','End session'))return;DB.scoop={...DB.scoop,attempts:0,ended:false,events:[],fuel:0,hours:0};commit('Ended the scooping session')}}});

/* treasury and payouts */
page('treasury','Treasury',()=>{const n=DB.players.length;
 view('treasury',head('Ship Treasury','Shared ship funds. Trade sales deposit here and fuel purchases come out of here. Payouts move credits into each crew member\'s personal balance.')+`
 <div class="grid2"><div class="card"><small class="muted">Available</small><div class="big">${money(DB.credits)}</div>
 <div class="row" style="margin-top:12px"><label class="f">Amount<input id="tAmt" type="number" min="1" step="1" value="1000" ${can('creditAdjust')?'':'disabled'}></label><button class="btn alt" data-act="withdraw" ${can('creditAdjust')?'':'disabled'}>Withdraw</button><button class="btn" data-act="deposit" ${can('creditAdjust')?'':'disabled'}>Deposit</button></div></div>
 <div class="card"><h3>Pay the crew from ship funds</h3><div class="row"><label class="f">Recipient<select id="tTo" data-on="preview">${'<option value="all">Every crew member</option>'+DB.players.map((p,i)=>`<option value="${i}">${esc(p.player)}</option>`).join('')}</select></label><label class="f">Credits each<input id="tEach" type="number" min="1" step="1" value="1000" data-live="preview" ${can('creditPayout')?'':'disabled'}></label></div><p class="small muted" id="tPrev" style="margin-top:8px"></p><button class="btn" data-act="payout" ${can('creditPayout')?'':'disabled'}>Confirm payout</button></div></div>
 <h3 style="margin-top:22px">Personal balances <button class="btn small alt" data-act="lkGoPersonal" style="margin-left:8px">Personal credits and lockers</button></h3><div class="scroll"><table><thead><tr><th>Crew member</th><th class="n">Credits</th></tr></thead><tbody>${DB.players.map(p=>`<tr><td>${esc(plabel(p))}</td><td class="n">${money(p.credits)}</td></tr>`).join('')}</tbody></table></div>`);ACTS.treasury.preview()},{acts:{
 preview(){const el=$('tPrev');if(!el)return;const a=num('tEach'),k=$('tTo').value==='all'?DB.players.length:1;el.textContent=`${k} recipient${k>1?'s':''} × ${money(a)} = ${money(a*k)}. Treasury after: ${money(DB.credits-a*k)}.`},
 deposit(){ACTS.treasury.adj(1)},lkGoPersonal(){toPersonal()},withdraw(){ACTS.treasury.adj(-1)},
 async adj(sign){if(!can('creditAdjust'))return;const a=num('tAmt');if(!posInt(a))return toast('Enter a positive whole number.');if(sign<0&&a>DB.credits)return toast('The treasury only holds '+money(DB.credits)+'.');if(!await confirmDlg(sign>0?'Deposit':'Withdraw',`${sign>0?'Deposit':'Withdraw'} ${money(a)} ${sign>0?'into':'from'} the ship treasury?`,sign>0?'Deposit':'Withdraw'))return;DB.credits+=sign*a;commit(`${sign>0?'Deposited':'Withdrew'} ${money(a)} ${sign>0?'into':'from'} the ship treasury`)},
 async payout(){if(!can('creditPayout'))return;const a=num('tEach'),to=$('tTo').value,list=to==='all'?DB.players:[DB.players[+to]];if(!posInt(a))return toast('Enter a positive whole payout.');const tot=a*list.length;if(tot>DB.credits)return toast('That needs '+money(tot)+'; the treasury holds '+money(DB.credits)+'.');
  if(!await confirmDlg('Confirm payout',`Pay ${money(a)} to ${to==='all'?'each of '+list.length+' crew members':list[0].player}, ${money(tot)} in total?`,'Pay'))return;list.forEach(p=>p.credits+=a);DB.credits-=tot;commit(`Paid ${money(a)} from ship funds to ${to==='all'?'every crew member':list[0].player}`)}}});

/* weekly ship costs (hired crew, services) and crew debts (loans for upgrades), paid from the treasury
   whenever pay is paid out (Pay page) or with Pay now. DB.shipCosts: {costs:[{id,name,weekly}], debts:[{id,name,owed,weekly}], last:day} */
const SC=()=>{let x=DB.shipCosts;if(!x||typeof x!=='object')x=DB.shipCosts={costs:[],debts:[],last:DB.calendar.day};x.costs=Array.isArray(x.costs)?x.costs:[];x.debts=Array.isArray(x.debts)?x.debts:[];if(x.last==null)x.last=DB.calendar.day;return x};
const scWeekly=()=>{const x=SC();return x.costs.reduce((a,c)=>a+(+c.weekly||0),0)+x.debts.filter(d=>+d.owed>0).reduce((a,d)=>a+Math.min(+d.weekly||0,+d.owed||0),0)};
function scDue(){const x=SC(),w=Math.max(0,Math.floor((DB.calendar.day-x.last)/7)),costs=w*x.costs.reduce((a,c)=>a+(+c.weekly||0),0),pays=x.debts.map(d=>Math.min(+d.owed||0,w*(+d.weekly||0)));return {w,costs,pays,total:costs+pays.reduce((a,b)=>a+b,0)}}
/* pay the unpaid weeks from the treasury; returns a history line, or '' when nothing is due */
function scSettle(){const x=SC(),D=scDue();if(!D.w)return '';if(!D.total){x.last+=D.w*7;return ''}DB.credits-=D.total;x.debts.forEach((d,i)=>{d.owed=Math.max(0,(+d.owed||0)-D.pays[i])});x.last+=D.w*7;
 return `ship weekly costs for ${D.w} week${D.w===1?'':'s'}: ${money(D.total)} from the treasury${DB.credits<0?' (the treasury is now overdrawn)':''}`}
const scOK=()=>can('creditAdjust');
page('shipcosts','Weekly costs and debts',()=>{const x=SC(),D=scDue(),ok=scOK(),d=ok?'':'disabled',debt=x.debts.reduce((a,b)=>a+(+b.owed||0),0);
 view('shipcosts',head('Weekly costs and debts','Hired crew, services and loan repayments the ship pays every week. They come out of the treasury whenever pay is paid out on the Pay page, or with Pay now.')+`
 <div class="card"><div class="row"><div class="grow"><small class="muted">Every week</small><div class="big">${money(scWeekly())}</div></div><div class="grow"><small class="muted">Unpaid</small><div class="big">${money(D.total)}</div><span class="muted small">${D.w} week${D.w===1?'':'s'} since the last payment</span></div>${debt?`<div class="grow"><small class="muted">Still owed</small><div class="big bad">${money(debt)}</div></div>`:''}</div>
  <div class="acts"><button class="btn" data-act="scPay" ${ok&&D.w?'':'disabled'}>Pay now from the treasury</button></div></div>
 <div class="grid2"><div class="card"><h3>Weekly costs</h3><p class="muted small">Wages for crew hired onto the ship, berthing, services: anything paid every week.</p>
  <table class="sctab"><tbody>${x.costs.map((c,i)=>`<tr><td><input data-on="scSet" data-l="costs" data-i="${i}" data-f="name" maxlength="80" value="${esc(c.name)}" ${d} aria-label="Cost"></td><td class="n"><input type="number" min="0" step="1" data-on="scSet" data-l="costs" data-i="${i}" data-f="weekly" value="${+c.weekly||0}" ${d} aria-label="Credits a week"></td><td class="n">${ok?`<button class="btn small alt" data-act="scDel" data-l="costs" data-i="${i}" aria-label="Remove">\u00d7</button>`:''}</td></tr>`).join('')||'<tr><td class="muted" colspan="3">None</td></tr>'}</tbody></table>
  ${ok?`<button class="btn small alt" data-act="scAdd" data-l="costs">Add a weekly cost</button>`:''}</div>
 <div class="card"><h3>Ship debts</h3><p class="muted small">Loans the crew took out together, such as for upgrades. Set a weekly payment and it is paid off over time.</p>
  <table class="sctab"><thead><tr><th>Owed to</th><th class="n">Owed</th><th class="n">Weekly payment</th><th></th></tr></thead><tbody>${x.debts.map((c,i)=>`<tr><td><input data-on="scSet" data-l="debts" data-i="${i}" data-f="name" maxlength="80" value="${esc(c.name)}" ${d} aria-label="Owed to"></td><td class="n"><input type="number" min="0" step="1" data-on="scSet" data-l="debts" data-i="${i}" data-f="owed" value="${+c.owed||0}" ${d} aria-label="Owed"></td><td class="n"><input type="number" min="0" step="1" data-on="scSet" data-l="debts" data-i="${i}" data-f="weekly" value="${+c.weekly||0}" ${d} aria-label="Weekly payment"></td><td class="n">${ok?`<button class="btn small alt" data-act="scExtra" data-i="${i}" ${+c.owed?'':'disabled'}>Pay extra</button><button class="btn small alt" data-act="scDel" data-l="debts" data-i="${i}" aria-label="Remove">\u00d7</button>`:''}</td></tr>`).join('')||'<tr><td class="muted" colspan="4">None</td></tr>'}</tbody></table>
  ${ok?`<button class="btn small alt" data-act="scAdd" data-l="debts">Add a debt</button>`:''}</div></div>`)},{acts:{
 scSet(el){if(!scOK())return;const x=SC(),it=x[el.dataset.l][+el.dataset.i];if(!it)return;const f=el.dataset.f;if(f==='name'){const v=el.value.trim();if(!v)return render();it.name=v}else it[f]=Math.max(0,Math.round(+el.value||0));commit(`Ship ${el.dataset.l==='costs'?'weekly cost':'debt'} ${it.name}: ${f==='name'?'renamed':f+' '+money(it[f])}`)},
 scAdd(b){if(!scOK())return;const x=SC(),l=b.dataset.l;x[l].push(l==='costs'?{id:uid(),name:'Hired crew member',weekly:0}:{id:uid(),name:'Loan',owed:0,weekly:0});commit(`Added a ship ${l==='costs'?'weekly cost':'debt'}`)},
 async scDel(b){if(!scOK())return;const x=SC(),l=b.dataset.l,it=x[l][+b.dataset.i];if(!it||!await confirmDlg('Remove',`Remove ${it.name}?`,'Remove',true))return;x[l].splice(+b.dataset.i,1);commit(`Removed ship ${l==='costs'?'weekly cost':'debt'} ${it.name}`)},
 async scPay(){if(!scOK())return;const D=scDue();if(!D.w)return;if(!await confirmDlg('Pay weekly costs',`Pay ${money(D.total)} from the treasury for ${D.w} week${D.w===1?'':'s'}? The treasury holds ${money(DB.credits)}.`,'Pay'))return;const t=scSettle();commit(t?'Paid '+t:'Weekly costs brought up to date')},
 async scExtra(b){if(!scOK())return;const x=SC(),it=x.debts[+b.dataset.i];if(!it)return;const v=await textDlg('Pay extra on '+it.name,`Amount from the treasury (${money(DB.credits)} available, ${money(it.owed)} owed)`,String(Math.min(+it.owed||0,Math.max(0,DB.credits))),'number');if(v==null)return;
  const n=Math.min(Math.round(+v),+it.owed||0);if(!(n>0))return toast('Enter a positive amount.');if(n>DB.credits)return toast('The treasury only holds '+money(DB.credits)+'.');DB.credits-=n;it.owed-=n;commit(`Paid ${money(n)} extra towards ship debt ${it.name}`)}}});

/* hull and repairs */
function repairCost(type,h,e,s){if(type==='hull'){if(!Number.isSafeInteger(h)||h<10||h%10)return {error:'Enter a positive multiple of 10 Hull points (1 ton of parts per 10 Hull).'};return {tons:h/10,desc:`${h} Hull restored (Routine 6+ Mechanic, 1 hour per point; 1 ton of spare parts per 10 Hull)`}}
 if(!Number.isInteger(e)||!Number.isInteger(s)||s<1||s>6)return {error:'Enter a whole-number Effect and a Severity from 1 to 6.'};const adj=e-s;if(adj<1)return {error:'Effect minus Severity is below 1. The rules give no parts cost, so the GM decides.'};return {tons:roundT((6-Math.min(6,adj))*.2),desc:`Critical hit repair: Effect ${e} − Severity ${s} = ${adj} (Engineer or Mechanic, 1D hours)`}}
page('hull','Hull & Repairs',()=>{const S=DB.set,hp=100*DB.hull/S.hullMax,R=DB.repair||{type:'hull',h:10,e:6,s:2},c=repairCost(R.type,R.h,R.e,R.s),spare=spareTotal();
 view('hull',head('Hull & Repairs','Hull changes in single points; repairs follow the Core Rulebook spare-parts accounting (p. 149).')+`
 <div class="grid2"><div class="card"><h3>Hull integrity</h3><div class="big">${DB.hull} / ${S.hullMax}</div>${meter(hp,'hull',`--mc:${hullColor(hp)}`)}<p class="muted">${Math.round(hp)}% integrity</p>
 <div class="row"><label class="f">Adjust by<input id="hAmt" type="number" min="1" step="1" value="1" ${can('shipDamage')?'':'disabled'}></label><button class="btn danger" data-act="dmg" ${can('shipDamage')?'':'disabled'}>Damage</button><button class="btn" data-act="heal" ${can('shipRestore')?'':'disabled'}>Repair</button></div>${can('shipDamage')||can('shipRestore')?'':'<p class="note">Only the GM (or crew given permission) adjusts hull directly. Repairs below use spare parts.</p>'}${shieldHTML()}</div>
 <div class="card"><h3>Ship repairs</h3>${pickHTML('repair',!can('repairShip')&&!gm())}<div class="row"><label class="f">Repair type<select id="rType" data-on="rUpd"><option value="hull" ${R.type==='hull'?'selected':''}>Hull damage</option><option value="critical" ${R.type==='critical'?'selected':''}>Critical hit</option></select></label>
 ${R.type==='hull'?`<div class="f"><label for="rH">Hull restored</label><div class="stepper"><button class="btn alt" data-act="hStep" data-d="-10" aria-label="10 less" ${R.h<=10?'disabled':''}>▼</button><input id="rH" type="number" min="10" step="10" value="${R.h}" data-on="rUpd"><button class="btn alt" data-act="hStep" data-d="10" aria-label="10 more">▲</button></div></div>`:''}</div>
 ${R.type==='hull'?(c.error?`<p class="bad" style="margin-top:10px">${esc(c.error)}</p>`:`<p style="margin-top:10px">${esc(c.desc)}</p><p><b>${fmt(c.tons)} t</b> of spare parts needed · <b>${fmt(spare)} t</b> aboard</p>${c.tons>spare?'<p class="bad">Not enough spare parts.</p>':''}`)
  :`<p style="margin-top:10px">Roll first, then choose which critical hit it repairs and whether it is a quick or a full repair. Full repair: Average (8+), and Effect minus Severity sets the spare parts (1 t, less 0.2 t per point above 1). Quick repair: 8+ after DM −Severity, lasts 1D hours.</p><p><b>${fmt(spare)} t</b> of spare parts aboard · ${CRITS().length} critical hit${CRITS().length===1?'':'s'} to repair</p>`}
 <button class="btn" data-act="repair" ${(R.type==='hull'?!c.error&&c.tons<=spare:CRITS().length>0)&&can('repairShip')?'':'disabled'}>Roll the repair</button>${can('repairShip')?'':'<p class="note">Anyone can prepare a repair; the GM, or a player with permission, confirms it.</p>'}</div></div>${critsHTML()}`)},{acts:{
 dmg(){ACTS.hull.adj(-1)},heal(){ACTS.hull.adj(1)},
 shMax(){if(!gmOK())return;const v=Math.max(0,Math.round(+$('shMaxIn').value||0));DB.set.shieldMax=v;DB.shield=Math.min(+DB.shield||0,v);commit(`Maximum shields set to ${v}`)},
 shDmg(){ACTS.hull.shAdj(-1)},shUp(){ACTS.hull.shAdj(1)},
 shAdj(sign){if(!(sign<0?can('shipDamage'):can('shipRestore')))return;const a=num('shAmt');if(!posInt(a))return toast('Enter a positive whole number.');const before=+DB.shield||0;DB.shield=sign<0?Math.max(0,before-a):Math.max(before,Math.min(shieldMax(),before+a));commit(`Shields ${sign<0?'hit':'raised'} from ${before} to ${DB.shield} / ${shieldMax()}`)},
 shReset(){if(!(gmOK()||can('shipRestore')))return;const M=shieldMax(),before=+DB.shield||0;if(before<=M)return;DB.shield=M;commit(`Shields reset from ${before} to their maximum, ${M}`)},
 shFull(){if(!(gmOK()||can('powerSwitch')))return;if(!shieldPowered())return toast('The shield generator is off or destroyed.');const before=+DB.shield||0;DB.shield=shieldMax();commit(`Shields recharged after combat: ${before} → ${DB.shield}`)},
 adj(sign){if(!(sign<0?can('shipDamage'):can('shipRestore')))return;const a=num('hAmt');if(!posInt(a))return toast('Enter a positive whole number.');const before=DB.hull;DB.hull=clamp(DB.hull+sign*a,0,DB.set.hullMax);commit(`Hull ${sign<0?'damaged':'repaired'} from ${before} to ${DB.hull}`)},
 hStep(b){const cur=$('rH')?num('rH'):10,h=Math.max(10,Math.round((cur+Number(b.dataset.d))/10)*10);DB.repair={...(DB.repair||{type:'hull',e:6,s:2}),type:'hull',h};persist();render();const nb=document.querySelector('[data-act="hStep"][data-d="'+b.dataset.d+'"]');if(nb&&!nb.disabled)nb.focus()},
 rUpd(){const t=$('rType').value;DB.repair={type:t,h:$('rH')?num('rH'):(DB.repair||{}).h||10,e:$('rE')?num('rE'):(DB.repair||{}).e??6,s:$('rS')?num('rS'):(DB.repair||{}).s??2};persist();render()},
 async repair(){if(!can('repairShip'))return;const R0=DB.repair||{type:'hull',h:10,e:6,s:2};if(R0.type!=='hull')return repairAny();const R=R0,c=repairCost(R.type,R.h,R.e,R.s);if(c.error||c.tons>spareTotal())return;
  {const G=await pickCheck('repair');if(!G)return;const a=critD6(),b=critD6(),tot=a+b+G.dm;if(tot<6){commit(`Hull repair failed: ${rollLine(a,b,G)} against Routine (6+). No parts used.`);return toast(`Repair failed (${tot} against 6+).`)}
   if(!await confirmDlg('Repair succeeded',`${rollLine(a,b,G)} against Routine (6+), Effect ${tot-6>=0?'+':''}${tot-6}. ${c.desc}. Use ${fmt(c.tons)} t of spare parts?`,'Use parts'))return}
  
  let left=c.tons;for(const x of DB.items.filter(x=>x.category==='repair')){const n=Math.min(left,x.tons);x.tons=roundT(x.tons-n);left=roundT(left-n)}DB.items=DB.items.filter(x=>x.category!=='repair'||x.tons>=.01);
  if(R.type==='hull')DB.hull=Math.min(DB.set.hullMax,DB.hull+R.h);commit(`${c.desc}; used ${fmt(c.tons)} t of spare parts`)}}});

comboPage('stores','Quartermaster','The ship\'s money and shared gear: the treasury, weekly costs and debts, and the communal locker. Personal credits and lockers are on the Crew page.',[
 {id:'treasury',title:'Treasury',sub:()=>money(DB.credits)},
 {id:'shipcosts',title:'Weekly costs and debts',sub:()=>{const t=scWeekly();return t?money(t)+' a week':'none'}},
 {id:'lockers',title:'Communal locker',sub:()=>{const n=(DB.lockers||[]).filter(x=>x.owner==='communal').length;return n+' item'+(n===1?'':'s')}}]);

/* ---- critical hits ----
   The Critical Hit Effects table used by the Roll20 ship sheet (2022 Core Rulebook). The GM can change any effect or add
   locations in GM Settings; DB.set.crits holds the edited table, otherwise the book's is used. */
const CRIT_RAW=[{id:"sensors",name:"Sensors",roll:"2",eff:["All checks to use sensors suffer DM-2","Sensors inoperative beyond Medium range","Sensors inoperative beyond Short range","Sensors inoperative beyond Close range","Sensors inoperative beyond Adjacent range","Sensors disabled"]},
 {id:"power",name:"Power Plant",roll:"3",eff:["Power reduced by 10%","Power reduced by 10%","Power reduced by 50%","Power reduced to 0","Hull Severity increased by +1. Power reduced to 0","Hull Severity increased by +1D6. Power reduced to 0"]},
 {id:"fuel",name:"Fuel",roll:"4",eff:["Leak - lose 1D6 tons of fuel per hour","Leak - lose 1D6 tons of fuel per round","Leak - lose 1D6 x 10% of fuel","Fuel tank destroyed","Fuel tank destroyed, Hull Severity increased by +1","Fuel tank destroyed, Hull Severity increased by +1D6"]},
 {id:"weapon",name:"Weapon",roll:"5",eff:["Random weapon suffers DM-1 when used","Random weapon disabled","Random weapon destroyed","Random weapon explodes, Hull Severity increased by +1","D3 random weapons explodes, Hull Severity increased by +1","1D6 random weapons explodes, Hull Severity increased by +1"]},
 {id:"armour",name:"Armour",roll:"6",eff:["Armour reduced by -1","Armour reduced by -1D3","Armour reduced by -1D6","Armour reduced by -1D6","Armour reduced by -2D6, Hull Severity increased by +1","Armour reduced by -2D6, Hull Severity increased by +1"]},
 {id:"hull",name:"Hull",roll:"7",eff:["Spacecraft suffers 1D6 damage","Spacecraft suffers 2D6 damage","Spacecraft suffers 3D6 damage","Spacecraft suffers 4D6 damage","Spacecraft suffers 5D6 damage","Spacecraft suffers 6D6 damage"]},
 {id:"mdrive",name:"M-Drive",roll:"8",eff:["All checks to control spacecraft suffer DM-1","All checks to control spacecraft suffer DM-1 and Thrust reduced by -1","All checks to control spacecraft suffer DM-1 and Thrust reduced by -1","All checks to control spacecraft suffer DM-1 and Thrust reduced by -1","Thrust reduced to zero","Thrust reduced to zero, Hull Severity increased by +1"]},
 {id:"cargo",name:"Cargo",roll:"9",eff:["10% of cargo destroyed","1D6 x 10% of cargo destroyed","2D6 x 10% of cargo destroyed","All cargo destroyed","All cargo destroyed, Hull Severity increased by +1","All cargo destroyed, Hull Severity increased by +1"]},
 {id:"jdrive",name:"J-Drive",roll:"10",eff:["All checks to use jump drive suffer DM-2","Jump drive disabled","Jump drive destroyed","Jump drive destroyed, Hull Severity increased by +1","Jump drive destroyed, Hull Severity increased by +1","Jump drive destroyed, Hull Severity increased by +1"]},
 {id:"crew",name:"Crew",roll:"11",eff:["Random occupant takes 1D6 damage","Life support fails within 1D6 hours","1D6 occupants take 2D6 damage","Life support fails within 1D6 rounds","All occupants take 3D6 damage","Life support fails"]},
 {id:"bridge",name:"Bridge",roll:"12",eff:["Random bridge station disabled","Computer reboots, all software unavailable this round and next","Computer damaged. Reduce Bandwidth -50%","Random bridge station destroyed. Occupant takes 1D6 x 1D6 damage","Computer destroyed","Random bridge station destroyed. Occupant takes 1D6 x 1D6 damage. Hull Severity increased by +1"]}];
const critTable=()=>Array.isArray(DB.set.crits)&&DB.set.crits.length?DB.set.crits:CRIT_RAW;
const critLoc=id=>critTable().find(c=>c.id===id)||{id,name:id,eff:[]};
const critEffect=(id,sev)=>(critLoc(id).eff||[])[sev-1]||'See the referee';
const CRITS=()=>Array.isArray(DB.crits)?DB.crits:(DB.crits=[]);
const critSev=id=>{const c=CRITS().find(x=>x.loc===id&&!x.patched);return c?c.sev:0};
function setCritSev(id,v){const list=CRITS(),c=list.find(x=>x.loc===id);if(!v){DB.crits=list.filter(x=>x.loc!==id);return}if(c){c.sev=v;c.patched=false}else list.push({id:uid(),loc:id,sev:v,day:DB.calendar.day})}
const critD6=()=>1+((Math.random()*6)|0);
const CRIT_ONCE=new Set(['hull']);
function critsHTML(){const E=gmOK(),H=can('shipDamage'),list=CRITS(),T=critTable(),canR=can('repairShip')||gm();
 return `<div class="card crits"><h3>Critical hits</h3>
  ${H?`<div class="row" style="align-items:flex-end"><label class="f grow">Location<select id="crL">${T.map(c=>`<option value="${esc(c.id)}">${c.roll?esc(c.roll)+': ':''}${esc(c.name)}</option>`).join('')}</select></label>
   <label class="f">Severity<select id="crS">${[1,2,3,4,5,6].map(v=>`<option>${v}</option>`).join('')}</select></label>
   <button class="btn alt" data-act="crRoll" title="Roll 2D on the location table">Roll location</button><button class="btn danger" data-act="crAdd">Add critical hit</button></div>`:''}
  ${list.length?`<div class="list crlist">${list.map(c=>{const L=critLoc(c.loc);return `<div class="item crit${c.patched?' patched':''}" style="--lc:${c.patched?'#e3c25a':'#ff4a55'}">
   <div class="crhead"><b>${esc(L.name)}</b><span class="pill">Severity ${c.sev}</span>${c.patched?`<span class="pill pat">Patched${c.ph?' for '+c.ph+' hours':''}</span>`:''}
    ${H?`<span class="sp"></span><button class="btn small alt" data-act="crSev" data-id="${c.id}" data-d="-1" aria-label="Lower severity" ${c.sev<=1?'disabled':''}>−</button><button class="btn small alt" data-act="crSev" data-id="${c.id}" data-d="1" aria-label="Raise severity" ${c.sev>=6?'disabled':''}>+</button>`:''}</div>
   <p>${esc(critEffect(c.loc,c.sev))}${c.sev>1?` <span class="muted small">(effects of lower Severities also apply)</span>`:''}</p>
   ${c.last?`<p class="muted small">${esc(c.last)}</p>`:''}
   <div class="acts">${c.patched||CRIT_ONCE.has(c.loc)?'':`<button class="btn small" data-act="crQuick" data-id="${c.id}" ${canR?'':'disabled'} title="Average (8+) Engineer check, DM −Severity, +1 for each earlier attempt">Quick repair (roll)${c.qa?' +'+c.qa:''}</button>`}${c.patched&&can('shipRestore')?`<button class="btn small alt" data-act="crWore" data-id="${c.id}">Patch wore off</button>`:''}${c.loc==='crew'&&H&&[1,3,5].includes(c.sev)?`<button class="btn small alt" data-act="crHurt" data-id="${c.id}">Apply crew injuries</button>`:''}<button class="btn small" data-act="crFull" data-id="${c.id}" ${canR?'':'disabled'} title="Engineer or Mechanic check; uses spare parts">Full repair (roll)</button>${can('shipRestore')?`<button class="btn small alt" data-act="crDel" data-id="${c.id}">Clear</button>`:''}</div></div>`}).join('')}</div>`:'<p class="empty">No critical hits.</p>'}
  <p class="muted small">A new hit on a damaged location takes the higher of its Severity or the old Severity + 1; past Severity 6 each hit does 6D extra damage. Quick repair: Average (8+) Engineer check, DM −Severity and +1 for each earlier attempt; the patch lasts 1D hours, and a new hit there ends it. Hull hits do their damage once, so they have no quick repair. Full repair: Engineer or Mechanic check, 1D hours, using spare parts (1 ton less 0.2 t per point of Effect over Severity). Rolls use the roller picked in Ship repairs. The effects table can be changed in GM Settings.</p></div>`}

/* rolled repairs for critical hits */
/* a hit on a location: the higher of the new Severity or the old one + 1; past Severity 6, 6D extra damage. Returns the history line. */
function critHit(loc,sev){const L=critLoc(loc),list=CRITS(),ex=list.find(x=>x.loc===loc);
 if(ex&&ex.sev>=6){let d=0;for(let k=0;k<6;k++)d+=critD6();const h0=DB.hull;DB.hull=Math.max(0,DB.hull-d);ex.patched=false;ex.ph=0;return `${L.name} hit again at Severity 6: 6D extra damage = ${d}, Hull ${h0} → ${DB.hull}`}
 if(ex){const was=ex.sev;ex.sev=Math.min(6,Math.max(sev,ex.sev+1));ex.patched=false;ex.ph=0;ex.qa=0;return `${L.name} critical hit now Severity ${ex.sev} (was ${was}, hit at ${sev}): ${critEffect(loc,ex.sev)}`}
 list.push({id:uid(),loc,sev,day:DB.calendar.day});return `Critical hit: ${L.name}, Severity ${sev}: ${critEffect(loc,sev)}`}
/* 2D on the location table */
function critRollLoc(){const r=critD6()+critD6(),T=critTable();return {r,L:T.find(c=>String(c.roll).split(/[-–,]/).map(Number).some((n,_,a)=>a.length===2?r>=a[0]&&r<=a[1]:n===r))}}
async function rollCritRepair(c,sevIn,pre){const G=pre?pre.G:await pickCheck('repair');if(!G)return;const sev=c?c.sev:Math.max(1,Math.min(6,+sevIn||1)),a=pre?pre.a:critD6(),b=pre?pre.b:critD6(),tot=a+b+G.dm,eff=tot-8,adj=eff-sev,name=c?critLoc(c.loc).name:'Critical hit',rs=`${rollLine(a,b,G)}, Effect ${eff>=0?'+':''}${eff}`;
 if(adj<1){if(c)c.last=`Last full repair failed (${rs}, Severity ${sev}).`;commit(`${name} repair failed: ${rs} against Severity ${sev}. No parts used.`);return toast('Repair failed.')}
 const tons=roundT((6-Math.min(6,adj))*.2),spare=spareTotal();if(tons>spare){if(c)c.last=`Repair would succeed but needs ${fmt(tons)} t of spare parts; ${fmt(spare)} t aboard.`;commit(`${name} repair needs ${fmt(tons)} t of spare parts, only ${fmt(spare)} t aboard (${rs})`);return toast('Not enough spare parts.')}
 if(!await confirmDlg('Repair succeeded',`${rs} against Severity ${sev}: Effect − Severity = ${adj}. Takes 1D hours and ${fmt(tons)} t of spare parts. Use them?`,'Use parts'))return;
 let left=tons;for(const x of DB.items.filter(x=>x.category==='repair')){const n=Math.min(left,x.tons);x.tons=roundT(x.tons-n);left=roundT(left-n)}DB.items=DB.items.filter(x=>x.category!=='repair'||x.tons>=.01);
 if(c)DB.crits=CRITS().filter(x=>x!==c);commit(`${name} critical hit (Severity ${sev}) repaired: ${rs}; used ${fmt(tons)} t of spare parts`)}

/* quick repair: Average (8+) Engineer, DM −Severity, +1 for each earlier attempt; the patch lasts 1D hours */
async function quickRepair(c,pre){const G=pre?pre.G:await pickCheck('repair');if(!G)return;const qa=c.qa||0,a=pre?pre.a:critD6(),bb=pre?pre.b:critD6(),tot=a+bb+G.dm-c.sev+qa,ok=tot>=8,rs=`2D6 ${a+bb} ${G.dm>=0?'+':'−'} ${Math.abs(G.dm)} − Severity ${c.sev}${qa?' + '+qa+' earlier attempt'+(qa>1?'s':''):''} = ${tot} (${G.desc})`;
  if(ok){c.patched=true;c.ph=critD6();c.qa=0}else c.qa=qa+1;c.last=`Quick repair ${ok?'worked':'failed'}: ${rs} against 8+.${ok?' Lasts '+c.ph+' hours.':''}`;commit(`${critLoc(c.loc).name} quick repair ${ok?`patched it for ${c.ph} hours`:'failed'}: ${rs} against Average (8+)`)}
/* "Roll the repair" for critical hits: roll once, then pick the hit and Quick or Full */
async function repairAny(){const list=CRITS();if(!list.length)return toast('There are no critical hits to repair.');const G=await pickCheck('repair');if(!G)return;const a=critD6(),b=critD6(),tot=a+b+G.dm;
 const opt=c=>{const L=critLoc(c.loc),q=tot-c.sev+(c.qa||0),f=tot-8-c.sev;return `<option value="${c.id}">${esc(L.name)}, Severity ${c.sev}${c.patched?' (patched)':''} · quick ${q>=8?'works':'fails'} · full ${f>=1?'works':'fails'}</option>`};
 const pick=await dialog('Repair roll',`<p>${esc(rollLine(a,b,G))}</p><label class="f">Repair<select id="rpWhich">${list.map(opt).join('')}</select></label>
  <label class="f">How<select id="rpHow"><option value="full">Full repair (Effect − Severity sets the spare parts, 1D hours)</option><option value="quick">Quick repair (8+ after DM −Severity, lasts 1D hours)</option></select></label>
  <p class="muted small">Hull hits have no quick repair. The roll is kept whichever you choose.</p>`,[{label:'Cancel',cls:'alt',value:null},{label:'Apply',value:()=>({id:$('rpWhich').value,how:$('rpHow').value})}]);
 if(!pick)return;const c=CRITS().find(x=>x.id===pick.id);if(!c)return;
 if(pick.how==='quick'){if(CRIT_ONCE.has(c.loc)||c.patched)return toast(c.patched?'That hit is already patched.':'Hull hits have no quick repair.');return quickRepair(c,{G,a,b})}
 return rollCritRepair(c,null,{G,a,b})}
Object.assign(ACTS.hull,{
 crRoll(){if(!can('shipDamage'))return;const r=critD6()+critD6(),T=critTable(),hit=T.find(c=>String(c.roll).split(/[-–,]/).map(Number).some((n,_,a)=>a.length===2?r>=a[0]&&r<=a[1]:n===r));if(!hit)return toast(`Rolled ${r}: no location has that number.`);$('crL').value=hit.id;toast(`Rolled ${r}: ${hit.name}.`)},
 crAdd(){if(!can('shipDamage'))return;commit(critHit($('crL').value,+$('crS').value))},
 crSev(b){if(!can('shipDamage'))return;const c=CRITS().find(x=>x.id===b.dataset.id);if(!c)return;c.sev=Math.max(1,Math.min(6,c.sev+(+b.dataset.d)));commit(`${critLoc(c.loc).name} critical hit set to Severity ${c.sev}`)},
 crDel(b){if(!can('shipRestore'))return;const c=CRITS().find(x=>x.id===b.dataset.id);if(!c)return;DB.crits=CRITS().filter(x=>x!==c);commit(`Cleared the ${critLoc(c.loc).name} critical hit`)},
 async crQuick(b){if(!(can('repairShip')||gm()))return;const c=CRITS().find(x=>x.id===b.dataset.id);if(!c||CRIT_ONCE.has(c.loc))return;return quickRepair(c)},
 crWore(b){if(!can('shipRestore'))return;const c=CRITS().find(x=>x.id===b.dataset.id);if(!c)return;c.patched=false;c.ph=0;c.last='The quick repair wore off.';commit(`${critLoc(c.loc).name}: the quick repair wore off (Severity ${c.sev})`)},
 async crHurt(b){if(!can('shipDamage'))return;const c=CRITS().find(x=>x.id===b.dataset.id);if(!c||!DB.players.length)return;const n=DB.players.length,idx=[...Array(n).keys()];
  let who,dice;if(c.sev===1){who=[idx[(Math.random()*n)|0]];dice=1}else if(c.sev===3){const k=Math.min(n,critD6());who=idx.sort(()=>Math.random()-.5).slice(0,k);dice=2}else{who=idx;dice=3}
  const rolls=who.map(i=>{let d=0;for(let k=0;k<dice;k++)d+=critD6();return [i,d]});
  if(!await confirmDlg('Crew injuries',`Crew critical hit, Severity ${c.sev}. Player characters only (NPC crew are up to you):\n${rolls.map(([i,d])=>DB.players[i].name+': '+dice+'D = '+d).join('\n')}\nApply this damage?`,'Apply damage',true))return;
  const out=[];for(const [i,d] of rolls)out.push(await applyDamage(i,d,'crew critical hit'));commit(out.join('; '))},
 crFull(b){if(!(can('repairShip')||gm()))return;const c=CRITS().find(x=>x.id===b.dataset.id);if(c)rollCritRepair(c)}});

/* energy shields (homebrew): a second pool above Hull. They recharge to full once combat ends, unless the generator has no power. */
const shieldMax=()=>Math.max(0,+DB.set.shieldMax||0);
function shieldPowered(){const L=DB.loadout;if(!L||!Array.isArray(L.slots))return true;const s=L.slots.filter(x=>x.part&&/shield/i.test((x.type||'')+' '+(x.part.name||''))),x2=(L.pextra||[]).filter(x=>/shield/i.test(x.name));if(!s.length&&!x2.length)return true;return s.some(x=>!['offline','destroyed'].includes(x.part.status))||x2.some(x=>x.status!=='offline')}
function shieldHTML(){const M=shieldMax(),E=gmOK(),H=can('shipDamage'),maxBox=`<div class="row"><label class="f">Maximum shields<input id="shMaxIn" type="number" min="0" step="1" value="${M}" ${E?'':'disabled'}></label><button class="btn alt" data-act="shMax" ${E?'':'disabled'}>Set</button></div>`;
 if(!M)return gm()?`<h4 style="margin-top:16px">Energy shields</h4><p class="muted small">No shields yet. Set a maximum here (the ship sheet's Shields maximum also fills it in).</p>${maxBox}`:'';const cur=Math.max(0,+DB.shield||0),pct=Math.min(100,100*cur/M),on=shieldPowered(),recharge=`<button class="btn alt" data-act="shFull" ${(E||can('powerSwitch'))&&on&&cur<M?'':'disabled'}>Combat over: recharge</button>`;
 return `<h4 style="margin-top:16px">Energy shields</h4><div class="big">${cur} / ${M}${cur>M?' <span class="pill ok">boosted</span>':''}</div>${meter(pct,'hull','--mc:var(--accent,#5fd6e6)')}<p class="muted small">${on?'Recharge to full once combat ends.':'<b class="bad">Generator off or destroyed:</b> shields do not recharge.'}</p>
 <div class="row"><label class="f">Adjust by<input id="shAmt" type="number" min="1" step="1" value="1" ${H?'':'disabled'}></label><button class="btn danger" data-act="shDmg" ${H?'':'disabled'}>Hit</button><button class="btn" data-act="shUp" ${can('shipRestore')?'':'disabled'}>Raise</button><button class="btn alt" data-act="shReset" ${(E||can('shipRestore'))&&cur>M?'':'disabled'} title="Bring boosted shields back down to the maximum">Reset boost</button></div>${gm()?maxBox.replace('</div>',recharge+'</div>'):`<div class="row">${recharge}</div>`}`}

/* the same item in the same locker stacks, whatever its capitals or spacing */
function lockerAdd(o){const key=x=>String(x||'').toLowerCase().replace(/\s+/g,' ').trim(),kind=x=>(x.sheet&&x.sheet.kind)||'gear';
 const ex=DB.lockers.find(x=>x.owner===o.owner&&key(x.name)===key(o.name)&&kind(x)===kind(o));
 if(ex){ex.qty=(+ex.qty||0)+(+o.qty||1);if(!ex.notes&&o.notes)ex.notes=o.notes;if(!ex.sheet&&o.sheet)ex.sheet=o.sheet;return ex}DB.lockers.push(o);return o}
