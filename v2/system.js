/* System View: the bodies of the system the ship is in. Sensor sweeps find them, surveys read their resources, and
   landing parties gather food, ore, raw materials or water. Every attempt can bring an encounter: in space from orbit,
   on the ground when the crew is down on a world. */
let svSel=null,svSkill={sweep:0,scan:0,food:0,ore:0,water:0},svProduct='Basic Ore',svTime=true;
const RATE=['None','Poor','Fair','Rich'],RATE_DM=[0,-2,0,2],RATE_X=[0,.5,1,1.5];
const BODY_TYPES={main:'Main world',garden:'Garden world',rock:'Rocky world',desert:'Desert world',ice:'Ice world',ocean:'Ocean world',belt:'Asteroid belt',gas:'Gas giant'};
const ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const RES=[['food','Food','Survival'],['ore','Ore and raw materials','Profession (belter) or Science (planetology)'],['water','Water (unrefined fuel)','Mechanic or Engineer']];
const clamp3=v=>Math.max(0,Math.min(3,v));
/* a system's map label is usually its main world; the star can have a name of its own (Teyara orbits Alpha Hydrae) */
const STAR_NAMES={'Sol':'Sol','Teyara':'Alpha Hydrae',"Esh'vara":'Iota Horologii'},WORLD_NAMES={'Sol':'Earth','Tau Ceti':'Eirene'};
/* Names. A system's map label is y.name. Homeworlds carry their world's name, so their star gets one of its own.
   Every core world (a capital, or any system in a "… Core Worlds" territory) has a named main world; elsewhere
   the main world is simply the star plus its orbit number. Generated names come from the hex, so they never change. */
const isHomeSys=y=>!!y.cap&&!STAR_NAMES[y.name];
const isCoreSys=y=>!!y.cap||/Core Worlds$/.test((T(y.i)||{}).name||'');
const nameMode=y=>{const sp=(T(y.i)||{}).sp||'';return sp==='Human'?'world':sp==='Kharak'?'kharak':'alien'};
let GN={k:'',star:new Map(),world:new Map()};
function genNames(){const k=DB.systems.length+'|'+DB.systems.reduce((a,y)=>a+(y.cap?y.i:0),0);if(GN.k===k)return GN;
 const used=new Set(DB.systems.map(y=>y.name.toLowerCase()));Object.values(STAR_NAMES).concat(Object.values(WORLD_NAMES)).forEach(n=>used.add(n.toLowerCase()));
 const star=new Map(),world=new Map();
 for(const y of [...DB.systems].sort((a,b)=>a.i-b.i)){const m=nameMode(y);
  if(isHomeSys(y))star.set(y.i,genName(mulberry(y.i*7919+17),m==='world'?'world':m,used));
  else if(isCoreSys(y)&&!WORLD_NAMES[y.name])world.set(y.i,genName(mulberry(y.i*104729+3),m,used))}
 return GN={k,star,world}}
const starNameOf=y=>(y.starName||'').trim()||STAR_NAMES[y.name]||genNames().star.get(y.i)||y.name;
const orbitNo=b=>b.orbit+1;
function mainNameOf(y,st){const w=(y.worldName||'').trim()||WORLD_NAMES[y.name];if(w)return w;if(isHomeSys(y))return y.name;const g=genNames().world.get(y.i);if(g)return g;
 const m=(st||svState(y.i,false)||{bodies:[]}).bodies.find(b=>b.main);return m?`${starNameOf(y)} ${orbitNo(m)}`:starNameOf(y)}
function autoName(b,y,st){const star=starNameOf(y);if(b.main)return mainNameOf(y,st);if(b.type==='belt'){const belts=st.bodies.filter(x=>x.type==='belt');return belts.length>1?`${star} belt ${orbitNo(b)}`:`${star} belt`}return `${star} ${orbitNo(b)}`}
function nameBodies(st,y){for(const b of st.bodies)if(!b.custom)b.name=autoName(b,y,st)}
/* Sol is charted in full */
function solBodies(y){const u=y.uwp&&y.uwp.length>=9?parts(y.uwp):{size:8,atmo:6,hydro:7};const B=(name,type,o)=>({name,type,custom:true,found:true,scanned:true,notes:'',att:{},atmo:0,hydro:0,food:0,ore:0,water:0,...o});
 const list=[B('Mercury','rock',{size:3,ore:2,notes:'Baked and airless. Solar mining stations on the night side.'}),B('Venus','desert',{tint:'venus',size:8,atmo:11,ore:1,notes:'Crushing, corrosive atmosphere. Cloud-top research aerostats.'}),
  B('Earth','main',{main:true,size:u.size,atmo:u.atmo,hydro:u.hydro,food:3,ore:1,water:3,notes:"Humanity's largest cultural and political center. Luna orbits it."}),
  B('Mars','desert',{tint:'mars',size:4,atmo:1,ore:2,water:1,notes:'Settled. Domed cities and the old terraforming works.'}),B('Asteroid Belt','belt',{size:0,ore:3,water:1,notes:'Ceres and the belter habitats.'}),
  B('Jupiter','gas',{gas:true,size:12,notes:"Europa's Thalassa Station lies under the ice of its moon."}),B('Saturn','gas',{tint:'saturn',gas:true,size:12,notes:'Titan and the ring refineries.'}),
  B('Uranus','gas',{tint:'ice',gas:true,size:12,notes:'Ice giant.'}),B('Neptune','gas',{tint:'deep',gas:true,size:12,notes:'Ice giant. Triton outpost.'}),B('Kuiper Belt','belt',{size:0,water:3,ore:1,notes:'Icy bodies far out; Pluto among them.'})];
 list.forEach((b,k)=>{b.id='b'+k;b.orbit=k});return list}
function genBodies(y){const r=mulberry(y.i*131+17),out=[],pk=a=>{const t=a.reduce((s,x)=>s+x[1],0);let v=r()*t;return (a.find(x=>(v-=x[1])<0)||a[0])[0]};
 const u=y.uwp&&y.uwp.length>=9?parts(y.uwp):null;
 if(u){const gardenish=u.atmo>=4&&u.atmo<=9&&u.hydro>=2,food=u.size===0?0:gardenish?(u.atmo>=5&&u.atmo<=8&&u.hydro>=4?3:2):u.atmo>=2&&u.hydro>=1?1:0;
  out.push({type:'main',main:true,name:'',size:u.size,atmo:u.atmo,hydro:u.hydro,food:clamp3(food+(r()<.2?-1:0)),ore:clamp3(u.size===0?3:1+(r()<.4?1:0)),water:clamp3(u.hydro>=5?3:u.hydro>=2?2:u.hydro>=1?1:r()<.3?1:0),found:true})}
 const gg=y.gas?1+(r()<.35?1:0):0;for(let k=0;k<gg;k++)out.push({type:'gas',gas:true,name:'',size:12,atmo:0,hydro:0,food:0,ore:0,water:0,found:true});
 const n=1+((r()*4)|0);for(let k=0;k<n;k++){const t=pk([['rock',3],['belt',2],['ice',2],['desert',2],['ocean',1],['garden',.6]]);
  const b={type:t,name:'',found:false,size:t==='belt'?0:1+((r()*9)|0),atmo:0,hydro:0,food:0,ore:0,water:0};
  if(t==='rock'){b.atmo=(r()*4)|0;b.ore=1+((r()*3)|0);b.water=r()<.3?1:0}
  if(t==='desert'){b.atmo=2+((r()*6)|0);b.ore=1+((r()*2)|0);b.food=r()<.2?1:0}
  if(t==='ice'){b.atmo=(r()*3)|0;b.hydro=2+((r()*6)|0);b.water=3;b.ore=r()<.5?1:0}
  if(t==='ocean'){b.atmo=4+((r()*5)|0);b.hydro=9+((r()*2)|0);b.water=3;b.food=1+((r()*2)|0)}
  if(t==='garden'){b.atmo=5+((r()*4)|0);b.hydro=4+((r()*5)|0);b.water=2;b.food=2+((r()*2)|0);b.ore=1}
  if(t==='belt'){b.ore=2+((r()*2)|0);b.water=r()<.5?1:0}
  out.push(b)}
 /* orbits: the main world sits in the middle band, gas giants further out */
 const inner=out.filter(b=>!b.main&&!b.gas&&b.type!=='ice'),outer=out.filter(b=>b.gas||b.type==='ice');const order=[];
 inner.forEach(b=>order.push(b));const m=out.find(b=>b.main);if(m)order.splice(Math.min(order.length,1+((r()*2)|0)),0,m);outer.forEach(b=>order.push(b));
 order.forEach((b,k)=>{b.id='b'+k;b.orbit=k;b.name='';b.scanned=false;b.notes='';b.att={}});
 return order}
const SURV=()=>DB.survey||(DB.survey={hex:{},pending:[]});
function svState(i,make){const S=SURV(),k=String(i),y=SBH.get(i);let st=S.hex[k];
 if(st&&y&&y.name==='Sol'&&!st.real){st.bodies=solBodies(y);st.real=1}
 if(!st){if(!y)return null;st={bodies:y.name==='Sol'?solBodies(y):genBodies(y),sweeps:0,events:[],...(y.name==='Sol'?{real:1}:{})};if(make)S.hex[k]=st}
 if(y)nameBodies(st,y);return st}
const svCan=()=>can('gatherRes');
const encPct=k=>DB.set[k]??{encSweep:5,encGather:15,encScoop:10}[k];
const d6=()=>1+((Math.random()*6)|0);
function sensorDM(){const L=DB.loadout;if(!L)return 0;const s=L.slots.filter(x=>x.type==='sensors'&&sysWorks(x.part)).map(x=>+x.part.rating).filter(Number.isFinite);return s.length?Math.max(...s):0}
function eatFood(t){let left=t;for(const x of DB.items.filter(x=>x.category==='food')){const n=Math.min(left,x.tons);x.tons=roundT(x.tons-n);left=roundT(left-n);if(left<=0)break}DB.items=DB.items.filter(x=>!(x.category==='food'&&x.tons<=0));return roundT(t-left)}
function passDays(n){if(!svTime||!n)return '';const need=roundT(crewAboard()*DB.set.foodRate*n/7),ate=eatFood(need);DB.calendar.day+=n;return ` ${n} day${n>1?'s':''} pass; the crew eats ${fmt(ate)} t of food${ate<need?` (short by ${fmt(roundT(need-ate))} t)`:''}.`}
function addCargo(name,cat,t,desc){const free=cargoFree(),put=Math.min(free,t);if(put>=.1){const ex=DB.items.find(y=>y.category===cat&&y.name===name);if(ex)ex.tons=roundT(ex.tons+put);else DB.items.push({id:uid(),name,category:cat,tons:roundT(put),description:desc})}return {put:put>=.1?roundT(put):0,lost:roundT(t-(put>=.1?put:0))}}
/* encounter checks: the GM sees the contact at once; a player's roll waits for the GM */
function encCheck(where,what,pct){if(!(Math.random()*100<pct))return null;
 const e={id:uid(),where,what,hex:DB.ship,day:DB.calendar.day,place:placeName(DB.ship)};
 if(gm()){setTimeout(()=>offerEncounter(e),50)}else{SURV().pending.push(e);toast(where==='ground'?'Contact on the ground! The GM will run an encounter.':'Contact on sensors! The GM will run an encounter.')}return e}
async function offerEncounter(e){const area=areaOf(e.hex),pool=encPool(area,e.where),en=weighted(pool);
 if(!en){toast(`No ${e.where} encounters are set up for ${AREA_NAME[area].toLowerCase()}.`);return}
 rollContact(en,area);const d=encDraft;
 const v=await dialog(e.where==='ground'?'Contact on the ground':'Contact on sensors',`<p class="muted">GM only. ${esc(e.what)} at ${esc(e.place)}.</p><h3>${esc(en.name)}</h3>${d.setup?`<p><b>${esc(d.setup)}</b>${d.note?' · '+esc(d.note):''}</p>`:''}${d.fleet.length?rosterHTML(d.fleet):''}`,[{label:'Later',cls:'alt',value:null},{label:'Run this encounter',value:'run'}]);
 SURV().pending=SURV().pending.filter(x=>x.id!==e.id);
 if(v==='run'){encTab='run';persist();go('encounters')}else{logEncounter(d,'Not run yet',d.fleet.map(r=>r.count+' × '+r.name).join(', '));encDraft=null;persist();render()}}
function pendingHTML(){const P=(SURV().pending||[]);if(!P.length)return '';return `<div class="frame pendenc"><div class="ptitle">Contacts waiting for the GM<i class="chev"></i></div>${P.map(e=>`<div class="pe"><span class="blip${e.where==='ground'?'':' red'}"></span><div class="grow"><b>${e.where==='ground'?'Ground':'Space'} contact</b><small>${esc(e.what)} · ${esc(e.place)} · ${esc(longDate(e.day))}</small></div>${gm()?`<button class="btn small" data-act="svRunPend" data-id="${esc(e.id)}">Roll and run</button><button class="btn small alt" data-act="svDropPend" data-id="${esc(e.id)}">Dismiss</button>`:'<span class="muted small">Waiting for the GM</span>'}</div>`).join('')}</div>`}
function bodyArt(b,R){if(b.gas)return `<circle r="${R}" class="gg ${b.tint||''}"/><path d="M${-R} ${-R*.3}Q0 ${-R*.45} ${R} ${-R*.3}M${-R*.95} ${R*.15}Q0 0 ${R*.95} ${R*.15}M${-R*.8} ${R*.55}Q0 ${R*.4} ${R*.8} ${R*.55}" class="ggb"/>`;
 if(b.type==='belt')return Array.from({length:9},(_,k)=>{const a=k/9*6.28;return `<circle cx="${Math.cos(a)*R}" cy="${Math.sin(a)*R*.5}" r="${2+(k%3)}" class="rk"/>`}).join('');
 return `<circle r="${R}" class="pl ${b.type} ${b.tint||''}"/>`}
function systemSVG(st,showHidden,starName){const list=st.bodies.filter(b=>b.found||showHidden),n=st.bodies.length,W=1000,H=250,x0=110,step=(W-x0-60)/Math.max(1,n);
 return `<svg class="sysmap" viewBox="0 0 ${W} ${n>6?H+30:H}" role="group" aria-label="System map"><circle cx="-160" cy="125" r="230" class="sun"/><circle cx="-160" cy="125" r="250" class="sunglow"/><text x="12" y="125" class="sunname">${esc(starName)}</text>
 ${st.bodies.map(b=>`<circle cx="-160" cy="125" r="${160+x0+step*b.orbit+step/2}" class="orb${b.found?'':' dim'}"/>`).join('')}
 ${list.map(b=>{const x=x0+step*b.orbit+step/2,R=b.gas?26:b.type==='belt'?24:9+Math.min(10,b.size||1)*1.2,sel=b.id===svSel;return `<g class="body${b.found?'':' hidden'}${sel?' sel':''}" data-act="svPick" data-id="${b.id}" transform="translate(${x} 125)" tabindex="0" role="button" aria-label="${esc(b.name)}">${sel?`<circle r="${R+10}" class="selring"/>`:''}${bodyArt(b,R)}<text y="${R+24+(n>6&&b.orbit%2?36:0)}" text-anchor="middle" class="bname">${esc(b.found?b.name:'Not found yet')}</text><text y="${R+42+(n>6&&b.orbit%2?36:0)}" text-anchor="middle" class="btype">${esc(b.found?BODY_TYPES[b.type]:BODY_TYPES[b.type]+' (GM)')}</text></g>`}).join('')}
 ${st.bodies.some(b=>!b.found)&&!showHidden?`<text x="${W-20}" y="${H-12}" text-anchor="end" class="btype">Sensors may find more</text>`:''}</svg>`}
function bodyPanel(b,st){const E=svCan(),G=gm(),u=b.main&&SBH.get(DB.ship),pop=u&&u.uwp&&u.uwp.length>=9?parts(u.uwp).pop:0;
 const rating=k=>b.scanned||G?`<span class="rt r${b[k]}">${RATE[b[k]]}</span>${!b.scanned&&G?' <em class="muted small">(GM)</em>':''}`:'<span class="rt unk">Unknown</span>';
 const act=([k,l,skill])=>{const known=b.scanned,rate=b[k],tries=(b.att||{})[k]||0,dm=pickGet(k).dm+RATE_DM[rate]-tries,ok=E&&known&&rate>0;
  return `<div class="gather"><div><b>${l}</b><small>${esc(skill)} · ${known?(rate?`${RATE[rate]} · total DM ${dm>=0?'+':''}${dm}${tries?` (worked ${tries} time${tries>1?'s':''})`:''}`:'Nothing to find here'):'Survey the body first'}</small></div>
  ${pickHTML(k,!E)}
  ${k==='ore'?`<label class="f">Take<select data-on="svProd" ${E?'':'disabled'}>${['Basic Ore','Basic Raw Materials'].map(n=>`<option ${n===svProduct?'selected':''}>${n}</option>`).join('')}</select></label>`:''}
  <button class="btn" data-act="svGather" data-k="${k}" ${ok?'':'disabled'}>${k==='food'?'Hunt and forage':k==='ore'?'Mine':'Collect water'}</button></div>`};
 const yy=SBH.get(DB.ship),sol=yy&&yy.name==='Sol',own=b.main?(yy&&yy.worldName||''):(b.custom&&!sol?b.name:sol?b.name:''),auto=b.main?(yy?(()=>{const w=yy.worldName;yy.worldName='';const n=mainNameOf(yy,st);yy.worldName=w;return n})():b.name):autoName({...b,main:false},yy,st);
 return `<div class="frame bodyp"><div class="ptitle">${esc(b.found?b.name:'Undiscovered body')}<i class="chev"></i></div>
 ${G?`<div class="row bname"><label class="f">Name${b.main?' (main world)':''}<input id="svBodyN" value="${esc(own)}" placeholder="${esc(auto)}" maxlength="60"></label><button class="btn small" data-act="svRename">Rename</button>${own&&!sol?`<button class="btn small alt" data-act="svRename" data-auto="1">Use ${esc(auto)}</button>`:''}</div>`:''}
 <div class="bhead"><canvas id="svPlanet" width="140" height="140"></canvas><dl class="kv"><dt>Type</dt><dd>${esc(BODY_TYPES[b.type])}</dd>${b.gas?'':`<dt>Size</dt><dd>${b.size?(b.size*1600).toLocaleString()+' km':'Belt'}</dd><dt>Atmosphere</dt><dd>${esc(ATMO[b.atmo]||'—')}</dd>`}${b.main&&pop?`<dt>Population</dt><dd>Inhabited (${pop})</dd>`:''}
 ${b.gas?'':`<dt>Food</dt><dd>${rating('food')}</dd><dt>Ore</dt><dd>${rating('ore')}</dd><dt>Water</dt><dd>${rating('water')}</dd>`}</dl></div>
 ${b.main&&pop>=4?'<p class="note">People live here. Gathering on their land may draw attention.</p>':''}
 ${b.gas?`<p>Fuel scooping happens on the Fuel page.</p><button class="btn" data-go="fuel">${icon('fuel')} Go to fuel scooping</button>`:
 !b.scanned?`<div class="gather"><div><b>Survey from orbit</b><small>Roll 2D + DM, 8 or more reads the body's resources. Takes 1D hours.</small></div>${pickHTML('scan',!E)}<span class="muted small">+ ship sensors DM ${sensorDM()>=0?'+':''}${sensorDM()}</span><button class="btn" data-act="svScan" ${E&&b.found?'':'disabled'}>${icon('sensor')} Survey</button></div>`:''}
 ${b.gas?'':`<h4>Landing party</h4>${RES.map(act).join('')}<label class="check"><input type="checkbox" data-on="svTime" ${svTime?'checked':''} ${E?'':'disabled'}> Time passes on the calendar and the crew eats</label>`}
 ${G?`<details class="gmedit"><summary>GM: edit this body</summary><div class="row">${['food','ore','water'].map(k=>`<label class="f">${k[0].toUpperCase()+k.slice(1)}<select data-on="svEdit" data-f="${k}">${RATE.map((l,v)=>`<option value="${v}" ${b[k]===v?'selected':''}>${l}</option>`).join('')}</select></label>`).join('')}<label class="check"><input type="checkbox" data-on="svEdit" data-f="found" ${b.found?'checked':''}> Found</label><label class="check"><input type="checkbox" data-on="svEdit" data-f="scanned" ${b.scanned?'checked':''}> Surveyed</label></div><label class="f">Notes<textarea data-on="svEdit" data-f="notes" maxlength="1000">${esc(b.notes||'')}</textarea></label></details>`:b.notes?`<p class="small">${esc(b.notes)}</p>`:''}</div>`}
page('sysview','System View',()=>{indexSystems();const i=DB.ship,y=SBH.get(i),G=gm(),E=svCan(),S=DB.set;
 if(!y){view('sysview',head('System View','The bodies of the star system your ship is in.')+pendingHTML()+`<div class="frame"><p class="empty">${G?'Your ship is in deep space. There is nothing here to survey or land on.':'No charted system here. If the crew has arrived somewhere new, the GM reveals it on the Star Chart.'}</p></div>`);return}
 const st=svState(i,false),hidden=st.bodies.filter(b=>!b.found).length,b=st.bodies.find(x=>x.id===svSel)||null;if(b&&!b.found&&!G)svSel=null;
 view('sysview',head('System View',`${y.rev||G?esc(y.name):'This system'}: sweep for bodies, survey them, and send landing parties for food, ore and water. Any of it can bring an encounter.`)+pendingHTML()+`
 <div class="frame"><div class="ptitle">${esc(starNameOf(y))} system${starNameOf(y)!==y.name?` · ${esc(y.name)}`:''} · ${esc(y.star||'')} star<i class="chev"></i></div>${systemSVG(st,G,starNameOf(y))}
 <div class="gather sweep"><div><b>Sensor sweep</b><small>Roll 2D + DM, 8 or more finds bodies; a better Effect finds more. Each sweep here is −1 DM. ${st.sweeps?`${st.sweeps} sweep${st.sweeps>1?'s':''} so far.`:''} ${G?`${hidden} not found yet.`:''}</small></div>
 ${pickHTML('sweep',!E)}<span class="muted small">+ ship sensors DM ${sensorDM()>=0?'+':''}${sensorDM()} · −${st.sweeps} repeats</span>
 <button class="btn" data-act="svSweep" ${E&&hidden?'':'disabled'}>${icon('sensor')} ${hidden||!G?'Sweep':'Everything found'}</button></div></div>
 <div class="bpwrap">${b?bodyPanel(b,st):'<div class="frame bodyp"><div class="ptitle">Select a body<i class="chev"></i></div><p class="muted">Pick a world, belt or gas giant on the map.</p></div>'}
 <div class="frame"><div class="ptitle">Log<i class="chev"></i></div>${st.events.length?`<div class="list svlog">${st.events.slice().reverse().map(e=>`<div class="item" style="--lc:${e.enc?'#ff4a55':e.good?'#5fd6e6':'#33495a'}"><div class="meta">${esc(longDate(e.day))} · ${esc(e.what)}${e.roll?` · 2D6 ${e.roll} ${e.dm>=0?'+':'−'} ${Math.abs(e.dm)} = ${e.roll+e.dm} · Effect ${e.roll+e.dm-8>=0?'+':''}${e.roll+e.dm-8}`:''}</div>${esc(e.text)}${e.enc?` <b class="bad">${e.enc==='ground'?'Ground contact!':'Sensor contact!'}</b>`:''}</div>`).join('')}</div>`:'<p class="empty">Nothing done here yet.</p>'}
 ${G?`<h4>Names</h4><div class="row"><label class="f">Star<input id="svStarN" value="${esc(y.starName||'')}" placeholder="${esc(starNameOf(y))}" maxlength="60"></label><label class="f">Main world<input id="svWorldN" value="${esc(y.worldName||'')}" placeholder="${esc(mainNameOf(y))}" maxlength="60"></label><button class="btn alt" data-act="svNames">Save names</button></div><p class="small muted">The other bodies take the star's name (${esc(starNameOf(y))} I, II…) unless you rename them.</p><h4>Encounter chances</h4><div class="row"><label class="f">Each sweep or survey (%)<input id="svEs" type="number" min="0" max="100" value="${encPct('encSweep')}" style="width:80px"></label><label class="f">Each landing (%)<input id="svEg" type="number" min="0" max="100" value="${encPct('encGather')}" style="width:80px"></label><label class="f">Each scooping attempt (%)<input id="svEf" type="number" min="0" max="100" value="${encPct('encScoop')}" style="width:80px"></label><button class="btn alt" data-act="svSaveEnc">Save</button></div><div class="acts"><button class="alt danger" data-act="svReset">Re-roll this system's bodies</button></div>`:''}
 ${E?'':'<p class="note">The GM, or a player with permission, rolls here.</p>'}</div></div>`);
 if(b){const c=$('svPlanet');if(c){if(b.gas){const g=c.getContext('2d'),r=mulberry(i*7+b.orbit);g.clearRect(0,0,140,140);const gr=g.createLinearGradient(0,20,0,120);const h=r()*360|0;gr.addColorStop(0,`hsl(${h},45%,60%)`);gr.addColorStop(.5,`hsl(${(h+25)%360},40%,45%)`);gr.addColorStop(1,`hsl(${h},35%,30%)`);g.fillStyle=gr;g.beginPath();g.arc(70,70,52,0,7);g.fill();g.globalAlpha=.25;g.fillStyle='#fff';for(let k=0;k<6;k++){g.fillRect(18,30+k*14+r()*6,104,2+r()*3)}g.globalAlpha=1}else drawPlanet(c,{size:b.size,atmo:b.atmo,hydro:b.hydro,port:'X',pop:0},i*13+b.orbit)}}},{acts:{
 svPick(el){svSel=svSel===el.dataset.id?null:el.dataset.id;render()},
 svSkill(el){svSkill[el.dataset.k]=Math.max(-6,Math.min(12,Math.round(Number(el.value)||0)));render()},
 svProd(el){svProduct=el.value},svTime(el){svTime=el.checked},
 async svSweep(){if(!svCan())return;const G=await pickCheck('sweep');if(!G)return;const st=svState(DB.ship,true),hid=st.bodies.filter(b=>!b.found);if(!hid.length)return;const roll=d6()+d6(),dm=G.dm+sensorDM()-st.sweeps,eff=roll+dm-8,h=d6();st.sweeps++;
  let text,found=[];if(eff>=0){const n=eff>=6?hid.length:Math.min(hid.length,1+Math.floor(eff/3));for(let k=0;k<n;k++){const b=hid.splice((Math.random()*hid.length)|0,1)[0];b.found=true;found.push(b)}text=`Found ${found.map(b=>b.name+' ('+BODY_TYPES[b.type].toLowerCase()+')').join(', ')}. ${h} hours.`}else text=`Nothing new on the scopes. ${h} hours.`;
  const e=encCheck('space','Sensor sweep',encPct('encSweep'));text+=` (${G.desc})`;st.events.push({day:DB.calendar.day,what:'Sensor sweep',roll,dm,text,good:found.length>0,enc:e?'space':''});st.events=st.events.slice(-60);commit(`Sensor sweep at ${placeName(DB.ship)}: ${text}`)},
 async svScan(){if(!svCan())return;const G=await pickCheck('scan');if(!G)return;const st=svState(DB.ship,true),b=st.bodies.find(x=>x.id===svSel);if(!b||b.scanned)return;const roll=d6()+d6(),dm=G.dm+sensorDM(),eff=roll+dm-8,h=d6();
  let text;if(eff>=0){b.scanned=true;text=`${b.name}: food ${RATE[b.food].toLowerCase()}, ore ${RATE[b.ore].toLowerCase()}, water ${RATE[b.water].toLowerCase()}. ${h} hours.`}else text=`${b.name}: the readings are unclear. ${h} hours.`;
  const e=encCheck('space','Survey of '+b.name,encPct('encSweep'));text+=` (${G.desc})`;st.events.push({day:DB.calendar.day,what:'Survey',roll,dm,text,good:eff>=0,enc:e?'space':''});st.events=st.events.slice(-60);commit(`Survey at ${placeName(DB.ship)}: ${text}`)},
 async svGather(btn){if(!svCan())return;const k=btn.dataset.k,G=await pickCheck(k);if(!G)return;const st=svState(DB.ship,true),b=st.bodies.find(x=>x.id===svSel);if(!b||!b.scanned||!b[k])return;b.att=b.att||{};const tries=b.att[k]||0,roll=d6()+d6(),dm=G.dm+RATE_DM[b[k]]-tries,eff=roll+dm-8,mult=RATE_X[b[k]];b.att[k]=tries+1;
  let text='',good=false,days=0;
  if(k==='water'){const base=eff<0?0:eff<=1?5:eff<=3?10:eff<=5?15:20,t=roundT(base*mult),h=d6()+d6(),sp=Math.max(0,DB.set.fuelCap-DB.fuel),add=Math.min(sp,t);DB.fuel=roundT(DB.fuel+add);good=add>0;text=t?(add?`${fmt(add)} t of water pumped into the fuel tanks${t>add?` (${fmt(roundT(t-add))} t more would not fit)`:''}. Unrefined. ${h} hours.`:`The fuel tanks are already full. ${h} hours.`):`No usable water collected. ${h} hours.`}
  else{days=d6();const base=k==='food'?(eff<0?0:eff<=1?.5:eff<=3?1:eff<=5?2:3):(eff<0?0:eff<=1?1:eff<=3?2:eff<=5?4:6),t=roundT(base*mult);
   if(t>0){const name=k==='food'?'Food':svProduct,r=addCargo(name,k==='food'?'food':'loot',t,k==='food'?'Gathered on '+b.name:'Mined on '+b.name);good=r.put>0;text=`${fmt(r.put)} t of ${name.toLowerCase()} into cargo${r.lost?` (${fmt(r.lost)} t left behind, the hold is full)`:''}.`;
    if(k==='ore'&&b.ore===3&&eff>=4&&Math.random()<.35){const rare=b.type==='belt'&&Math.random()<.5?'Crystals and Gems':'Uncommon Ore',r2=addCargo(rare,'loot',1,'Mined on '+b.name);if(r2.put)text+=` A rich seam: ${fmt(r2.put)} t of ${rare.toLowerCase()}.`}}
   else text=eff<=-6?'Nothing gathered, and someone was hurt (the GM decides how).':'Nothing worth taking.';text+=passDays(days)}
  if(eff<=-6&&k!=='water'){const r=mishapAdvice(eff),who=G.p?G.p.name:'the roller';text+=` Suggested: ${r.n}D damage to ${who}.`;
   if(gm()&&DB.players.length){const roll=Array.from({length:r.n},()=>d6()).reduce((a,b)=>a+b,0);
    const pick=await dialog('Someone was hurt',`<p>Effect ${eff}: the landing party had an accident. ${esc(r.why)}</p><p>Suggested: <b>${r.n}D</b> damage to ${esc(who)} (rolled ${roll}). Change it, or apply none.</p>
     <div class="row"><label class="f">Who<select id="mhP">${DB.players.map((p,i)=>`<option value="${i}" ${i===G.who?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label><label class="f">Damage<input id="mhD" type="number" min="1" step="1" value="${roll}"></label></div>`,
     [{label:'No injury',cls:'alt',value:null},{label:'Apply damage',cls:'danger',value:()=>({i:+$('mhP').value,d:Math.round(+$('mhD').value)})}]);
    if(pick&&pick.d>0)text+=' '+(await applyDamage(pick.i,pick.d,'gathering mishap'))+'.';else text+=' The GM ruled no injury.'}}
  text+=` (${G.desc})`;const e=encCheck('ground',`${k==='food'?'Hunting and foraging':k==='ore'?'Mining':'Collecting water'} on ${b.name}`,encPct('encGather'));
  st.events.push({day:DB.calendar.day,what:`${k==='food'?'Hunting and foraging':k==='ore'?'Mining':'Water'} on ${b.name}`,roll,dm,text,good,enc:e?'ground':''});st.events=st.events.slice(-60);commit(`${b.name}: ${text}`)},
 svEdit(el){if(!gm())return;const st=svState(DB.ship,true),b=st.bodies.find(x=>x.id===svSel);if(!b)return;const f=el.dataset.f;if(f==='found'||f==='scanned')b[f]=el.checked;else if(['food','ore','water'].includes(f))b[f]=+el.value;else if(f==='name'){const v=el.value.trim();if(v){b.name=v.slice(0,60);b.custom=true}}else b.notes=el.value.slice(0,1000);if(f==='notes')persist();else commit('Edited '+b.name)},
 svRename(el){if(!gm())return;const y=SBH.get(DB.ship),st=svState(DB.ship,true),b=st&&st.bodies.find(x=>x.id===svSel);if(!y||!b)return;
  const v=el.dataset.auto?'':$('svBodyN').value.trim().slice(0,60),old=b.name;
  if(b.main)y.worldName=v;else if(v){b.name=v;b.custom=true}else if(y.name==='Sol')return toast("Sol's planets keep their real names. Type a new name instead.");else b.custom=false;
  nameBodies(st,y);if(b.main)indexSystems();commit(b.name===old?'':`Renamed ${old} to ${b.name}`)},
 svNames(){if(!gm())return;const y=SBH.get(DB.ship);if(!y)return;y.starName=$('svStarN').value.trim().slice(0,60);y.worldName=$('svWorldN').value.trim().slice(0,60);commit(`Named the star ${starNameOf(y)} and the main world ${mainNameOf(y)}`)},
 svSaveEnc(){if(!gm())return;const v=id=>Math.max(0,Math.min(100,Math.round(num(id))));DB.set.encSweep=v('svEs');DB.set.encGather=v('svEg');DB.set.encScoop=v('svEf');commit('Updated encounter chances for sweeps, landings and scooping')},
 async svReset(){if(!gm()||!await confirmDlg('Re-roll the bodies','Throw away this system\'s bodies, surveys and log, and roll new ones?','Re-roll',true))return;delete SURV().hex[String(DB.ship)];svSel=null;commit('Re-rolled the bodies of '+placeName(DB.ship))},
 svRunPend(b){const e=(SURV().pending||[]).find(x=>x.id===b.dataset.id);if(e&&gm())offerEncounter(e)},
 svDropPend(b){if(!gm())return;SURV().pending=SURV().pending.filter(x=>x.id!==b.dataset.id);commit('Dismissed a waiting contact')}}});

/* a gathering trip that fails by 6 or more hurts someone. The GM decides; the hub suggests damage by how badly it went. */
function mishapAdvice(eff){return eff<=-10?{n:3,why:'A disaster: a fall, a cave-in or an animal attack.'}:eff<=-8?{n:2,why:'A serious accident.'}:{n:1,why:'A minor injury: a cut, a sprain, a bad fall.'}}
