/* Fleet movement markers on the Star Chart.
   A marker is an arrow drawn through hexes in order, with a fleet icon at the start.
   Revealed markers live in DB.fleetMarks (everyone gets them); hidden ones in DB.fleetMarksGm (GM doc only). */
const FLEET_SIZES=[['Patrol','1 to 3 ships',3],['Squadron','4 to 10 ships',4.5],['Task force','10 to 30 ships',6],['Fleet','30 to 100 ships',8],['Armada','100 or more ships',11]];
let fleetDraw=null,fleetHits=[];
function fleetAll(G=gm()){return [...(DB.fleetMarks||[]),...(G?(DB.fleetMarksGm||[]):[])]}
function fleetFind(id){return fleetAll().find(f=>f.id===id)}
function fleetSave(f,text){DB.fleetMarks=(DB.fleetMarks||[]).filter(x=>x.id!==f.id);DB.fleetMarksGm=(DB.fleetMarksGm||[]).filter(x=>x.id!==f.id);
 (f.rev?DB.fleetMarks:DB.fleetMarksGm).push(f);commit(text,!f.rev);req()}
function fleetDel(f){DB.fleetMarks=(DB.fleetMarks||[]).filter(x=>x.id!==f.id);DB.fleetMarksGm=(DB.fleetMarksGm||[]).filter(x=>x.id!==f.id);commit('Removed fleet marker: '+f.name,!f.rev);req()}
function fleetWidth(f){return (FLEET_SIZES.find(z=>z[0]===f.size)||FLEET_SIZES[1])[2]}
function fleetSides(){const s=new Set();for(const t of DB.terr){if(t.group)s.add(t.group);if(t.species)s.add(t.species)}s.delete('');return [...s].sort()}
function fleetSideColor(side){const t=DB.terr.find(t=>t.group===side||t.species===side);if(!t)return '#f2b54a';return t.relation==='hostile'?'#e4232d':t.relation==='friendly'||t.relation==='allied'||/accord|human/i.test(side)?'#5fd6e6':'#f2b54a'}
function fleetDayFromDate(v){if(!v)return null;const a=Date.parse(v+'T12:00:00Z'),b=Date.parse(DB.calendar.start+'T12:00:00Z');return isFinite(a)&&isFinite(b)?Math.round((a-b)/864e5):null}
function fleetArrived(f){return f.arrive!=null&&(DB.calendar.day||0)>=f.arrive}
function fleetWhen(f){if(f.arrive==null)return '';const d=f.arrive-(DB.calendar.day||0);return d<=0?`Arrived ${dateOf(f.arrive)}`:`Arrives ${dateOf(f.arrive)} · in ${d} day${d===1?'':'s'}`}

/* drawing: g is in screen pixels, P(i) gives a hex centre, u scales line sizes (1 on screen) */
function fleetSmooth(pts){if(pts.length<3)return pts;let q=pts;for(let it=0;it<2;it++){const o=[q[0]];for(let k=0;k<q.length-1;k++){const [x0,y0]=q[k],[x1,y1]=q[k+1];o.push([x0*.75+x1*.25,y0*.75+y1*.25],[x0*.25+x1*.75,y0*.25+y1*.75])}o.push(q[q.length-1]);q=o}return q}
function fleetShape(g,P,u,f,path,alpha,preview,phase){const L1=phase!=='icon',L2=phase!=='line';
 const raw=path.map(P),w=fleetWidth(f)*u,col=f.color||fleetSideColor(f.side),arrived=!preview&&fleetArrived(f);
 g.save();g.lineJoin='round';g.lineCap='round';
 let icon=null,dir=-Math.PI/2;
 if(raw.length>1){
  let pts=fleetSmooth(raw);const n=pts.length;
  const a0=Math.atan2(raw[1][1]-raw[0][1],raw[1][0]-raw[0][0]),a1=Math.atan2(raw[raw.length-1][1]-raw[raw.length-2][1],raw[raw.length-1][0]-raw[raw.length-2][0]);
  const [ex0,ey0]=pts[n-1],gap=9*u,ex=ex0-Math.cos(a1)*gap,ey=ey0-Math.sin(a1)*gap,head=w*1.5+9*u,lx=ex-Math.cos(a1)*head*.75,ly=ey-Math.sin(a1)*head*.75;
  const start=[raw[0][0]-Math.cos(a0)*18*u,raw[0][1]-Math.sin(a0)*18*u];
  pts=[start,...pts.slice(0,-1),[lx,ly]];
  g.globalAlpha=alpha*(arrived?.38:1);
  if(L1){const line=()=>{g.beginPath();pts.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y))};
  const dash=!f.rev&&!preview;
  if(dash)g.setLineDash([w*1.8,w*1.1]);
  line();g.strokeStyle='rgba(2,5,9,.8)';g.lineWidth=w+5*u;g.stroke();
  line();g.strokeStyle='rgba(236,242,246,.92)';g.lineWidth=w+2*u;g.stroke();
  line();g.strokeStyle=col;g.lineWidth=w;g.stroke();g.setLineDash([]);
  const tri=()=>{g.beginPath();g.moveTo(ex,ey);g.lineTo(ex-Math.cos(a1-.55)*head,ey-Math.sin(a1-.55)*head);g.lineTo(ex-Math.cos(a1+.55)*head,ey-Math.sin(a1+.55)*head);g.closePath()};
  tri();g.strokeStyle='rgba(2,5,9,.85)';g.lineWidth=4*u;g.stroke();tri();g.strokeStyle='rgba(236,242,246,.92)';g.lineWidth=1.6*u;g.fillStyle=col;g.fill();g.stroke()}
  icon=arrived?[ex0+Math.cos(a1)*18*u,ey0+Math.sin(a1)*18*u]:start;dir=arrived?a1:a0}
 else if(raw.length)icon=[raw[0][0],raw[0][1]-18*u];
 g.globalAlpha=alpha;
 if(!icon||!L2){g.restore();return null}
 const [x,y]=icon,r=9*u;
 g.beginPath();g.arc(x,y,r,0,7);g.fillStyle='rgba(8,14,20,.94)';g.fill();g.lineWidth=2*u;g.strokeStyle=col;if(!f.rev&&!preview)g.setLineDash([3*u,2*u]);g.stroke();g.setLineDash([]);
 g.translate(x,y);g.rotate(dir);g.fillStyle=col;
 for(const dx of [-3.2,2.2]){g.beginPath();g.moveTo((dx+3.4)*u,0);g.lineTo((dx-2)*u,-4.2*u);g.lineTo((dx-.6)*u,0);g.lineTo((dx-2)*u,4.2*u);g.closePath();g.fill()}
 g.restore();return {x,y,r}}
function fleetLabel(g,f,h,u){const txt=f.name+(f.size?' · '+f.size:'');g.save();g.font=`700 ${Math.round(12*u)}px 'Barlow Condensed',sans-serif`;g.textBaseline='top';g.textAlign='center';g.lineJoin='round';
 g.lineWidth=3.5*u;g.strokeStyle='rgba(2,5,9,.92)';g.strokeText(txt,h.x,h.y+h.r+3*u);g.fillStyle=f.color||fleetSideColor(f.side);g.fillText(txt,h.x,h.y+h.r+3*u);g.restore()}
function drawFleets(g,P,u,s,G,exporting,phase){
 if(!exporting){if(phase!=='line')fleetHits=[];if(!L.fleets&&!fleetDraw)return}
 const dpr0=g.getTransform();
 for(const f of fleetAll(G)){if(!f.path||!f.path.length||(fleetDraw&&fleetDraw.f.id===f.id))continue;
  g.save();const h=fleetShape(g,P,u,f,f.path,1,false,phase);g.setTransform(dpr0);g.restore();if(!h)continue;
  if(exporting||s>=.5||(typeof sel!=='undefined'&&sel&&sel.type==='fleet'&&sel.f.id===f.id))fleetLabel(g,f,h,u);
  if(!exporting){fleetHits.push({f,x:h.x,y:h.y});if(typeof sel!=='undefined'&&sel&&sel.type==='fleet'&&sel.f.id===f.id){g.strokeStyle='#eaffff';g.lineWidth=1.6;g.beginPath();g.arc(h.x,h.y,h.r+5,0,7);g.stroke()}}}
 if(fleetDraw&&!exporting){const f=fleetDraw.f;g.save();const h=fleetShape(g,P,u,f,fleetDraw.path,.9,true,phase);g.setTransform(dpr0);g.restore();if(phase!=='line')
  fleetDraw.path.forEach((i,k)=>{const [x,y]=P(i);g.fillStyle='#eaffff';g.font="700 11px 'Barlow Condensed',sans-serif";g.textAlign='center';g.textBaseline='middle';g.lineWidth=3;g.strokeStyle='rgba(2,5,9,.9)';g.strokeText(k+1,x,y-16);g.fillText(k+1,x,y-16)});if(h)fleetLabel(g,f,h,u)}}

/* chart taps: returns true when the tap was used */
function fleetTap(p,wx,wy){
 if(fleetDraw){const i=hexAt(wx,wy);if(i<0||!inArea(i))return true;const path=fleetDraw.path;
  if(path.length&&path[path.length-1]===i)path.pop();else path.push(i);showFleetDraw();req();return true}
 if(!L.fleets)return false;
 for(const h of fleetHits)if((h.x-p.x)**2+(h.y-p.y)**2<14*14){showFleet(h.f);return true}
 return false}

/* panel views */
function fleetRow(f){const c=f.color||fleetSideColor(f.side);return `<button class="wrow" data-fleet="${esc(f.id)}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:left"><span style="width:12px;height:12px;border-radius:50%;background:${esc(c)};flex:none"></span><span style="flex:1"><b>${esc(f.name)}</b><br><span class="small muted">${esc([f.side,f.size,fleetWhen(f)].filter(Boolean).join(' · '))}</span></span>${!f.rev?'<span class="pill st-hidden">hidden</span>':''}</button>`}
function showFleetList(){sel={type:'fleets'};const list=fleetAll();
 pbody.innerHTML=`<h2>Fleet movements</h2><p class="sub">${gm()?'Every fleet marker. Hidden ones show dashed and only you can see them.':'Fleet movements the GM has shown.'}</p>${list.length?`<div class="list">${list.map(fleetRow).join('')}</div>`:'<p>No fleet markers yet.</p>'}${gm()?'<div class="acts"><button data-pact="fleetNew">New fleet marker</button></div>':''}`;openPanel()}
function showFleet(f){sel={type:'fleet',f};const a=f.path&&f.path.length?f.path[0]:null,b=f.path&&f.path.length?f.path[f.path.length-1]:null,c=f.color||fleetSideColor(f.side);
 pbody.innerHTML=`<h2 style="color:${esc(c)}">${esc(f.name)}</h2><div class="pills">${f.side?`<span class="pill">${esc(f.side)}</span>`:''}${f.size?`<span class="pill" title="${esc((FLEET_SIZES.find(z=>z[0]===f.size)||[])[1]||'')}">${esc(f.size)}</span>`:''}${f.arrive!=null?`<span class="pill">${esc(fleetWhen(f))}</span>`:''}${gm()&&!f.rev?'<span class="pill st-hidden">Hidden from players</span>':''}</div>
 <p class="sub" style="margin-top:10px">${a==null?'No path drawn yet.':a===b?'At '+esc(placeName(a)):`From ${esc(placeName(a))} to ${esc(placeName(b))} · ${f.path.length} hexes`}</p>
 ${gm()?`<div class="acts"><button data-pact="fleetEdit">Edit</button><button class="alt" data-pact="fleetPath">Redraw path</button><button class="alt" data-pact="fleetRev">${f.rev?'Hide from players':'Show to players'}</button><button class="alt" data-pact="fleetDel">Delete</button></div>`:''}
 <div class="acts"><button class="alt" data-pact="fleetList">All fleets</button></div>`;openPanel();req()}
function showFleetDraw(){if(!fleetDraw)return;sel={type:'fdraw'};const P=fleetDraw.path;
 pbody.innerHTML=`<h2>Draw the path: ${esc(fleetDraw.f.name)}</h2><p class="sub">Tap hexes in the order the fleet moves through them. Tap the last hex again to take it off. The arrow points at the last hex.</p>
 <p>${P.length?P.map((i,k)=>`${k+1}. ${esc(placeName(i))}`).join('<br>'):'<span class="muted">No hexes yet.</span>'}</p>
 <div class="acts"><button data-pact="fleetDone" ${P.length?'':'disabled'}>Done</button><button class="alt" data-pact="fleetUndo" ${P.length?'':'disabled'}>Undo last</button><button class="alt" data-pact="fleetCancel">Cancel</button></div>`;openPanel()}
function fleetRefresh(t){if(t==='fleets')showFleetList();else if(t==='fleet'){const f=fleetFind(sel.f.id);if(!f){closePanel();return}showFleet(f)}else if(t==='fdraw'){if(fleetDraw)showFleetDraw();else closePanel()}}

async function fleetForm(f){const sides=fleetSides(),isNew=!f;f=f?{...f}:{id:'fl'+uid(),name:'',side:'',color:'',size:'Squadron',arrive:null,rev:false,path:[]};
 const v=await dialog(isNew?'New fleet marker':'Edit fleet marker',`<div class="form">
  <label>Name<input id="flN" maxlength="60" value="${esc(f.name)}" placeholder="e.g. Kharak 3rd Raid Group"></label>
  <label>Side<input id="flS" maxlength="40" list="flSL" value="${esc(f.side)}" oninput="if(!document.getElementById('flC').dataset.set)document.getElementById('flC').value=fleetSideColor(this.value)"><datalist id="flSL">${sides.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></label>
  <label>Colour<input id="flC" type="color" value="${esc(f.color||fleetSideColor(f.side))}" ${f.color?'data-set="1"':''} oninput="this.dataset.set=1"></label>
  <label>Size<select id="flZ">${FLEET_SIZES.map(z=>`<option value="${z[0]}" ${z[0]===f.size?'selected':''}>${z[0]} (${z[1]})</option>`).join('')}</select></label>
  <label>Arrives (campaign date, leave blank if unknown)<input id="flD" type="date" value="${f.arrive!=null?dateOf(f.arrive):''}"></label>
  <label class="check"><input type="checkbox" id="flR" ${f.rev?'checked':''}> Show to players</label></div>`,
  [{label:'Cancel',cls:'alt',value:null},{label:isNew?'Next: draw the path':'Save',value:()=>({name:$('flN').value.trim(),side:$('flS').value.trim(),color:$('flC').value,size:$('flZ').value,arrive:fleetDayFromDate($('flD').value),rev:$('flR').checked})}]);
 if(!v)return;if(!v.name)return toast('Give the fleet a name.');Object.assign(f,v);
 if(isNew)fleetStartDraw(f);else{fleetSave(f,'Updated fleet marker: '+f.name);showFleet(f)}}
function fleetStartDraw(f){fleetDraw={f,path:(f.path||[]).slice()};if(!L.fleets){L.fleets=true;const b=document.querySelector('[data-layer="fleets"]');if(b)b.setAttribute('aria-pressed',true)}showFleetDraw();req()}
Object.assign(PACT,{
 fleetList:()=>showFleetList(),
 fleetNew:()=>{if(gmOK())fleetForm(null)},
 fleetEdit:()=>{if(gmOK()&&sel.f)fleetForm(fleetFind(sel.f.id))},
 fleetPath:()=>{if(gmOK()&&sel.f)fleetStartDraw({...fleetFind(sel.f.id)})},
 fleetRev:()=>{if(!gmOK())return;const f={...fleetFind(sel.f.id)};f.rev=!f.rev;fleetSave(f,(f.rev?'Showed':'Hid')+' fleet marker: '+f.name);showFleet(f)},
 fleetDel:async()=>{if(!gmOK())return;const f=fleetFind(sel.f.id);if(!f)return;const ok=await dialog('Delete fleet marker',`<p>Delete <b>${esc(f.name)}</b>?</p>`,[{label:'Cancel',cls:'alt',value:false},{label:'Delete',value:true}]);if(!ok)return;fleetDel(f);showFleetList()},
 fleetDone:()=>{if(!fleetDraw||!fleetDraw.path.length)return;const f={...fleetDraw.f,path:fleetDraw.path.slice()};const isNew=!fleetFind(f.id);fleetDraw=null;fleetSave(f,(isNew?'Added':'Moved')+' fleet marker: '+f.name);showFleet(f)},
 fleetUndo:()=>{if(fleetDraw){fleetDraw.path.pop();showFleetDraw();req()}},
 fleetCancel:()=>{const id=fleetDraw&&fleetDraw.f.id;fleetDraw=null;const f=id&&fleetFind(id);if(f)showFleet(f);else showFleetList();req()}});
pbody.addEventListener('click',e=>{const b=e.target.closest('[data-fleet]');if(!b)return;const f=fleetFind(b.dataset.fleet);if(!f)return;showFleet(f);if(f.path&&f.path.length){const i=f.path[0];flyTo(CX[i],CY[i],Math.max(V.s,1.2))}});
{const b=document.getElementById('fleetBtn');if(b)b.onclick=()=>showFleetList()}
