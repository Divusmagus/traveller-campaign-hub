/* Vehicles page (Ship group): every vehicle and large drone the crew owns, with its stats and current Hull.
   A vehicle is a cargo item with category 'vehicle' (bought in the Dock & Garage or added here):
   {id,name,category:'vehicle',tons,cp (compendium id),hull (current),hullMax,deployed (bool),where,notes}.
   Deployed vehicles are off the ship (left on a world, out on a mission) and take no cargo space. */
const VEHV={open:{}};
const vehList=()=>(DB.items||[]).filter(x=>x.category==='vehicle');
const vehCp=x=>x&&x.cp?cpAll().find(e=>e.id===x.cp):null;
const vehMax=x=>{const e=vehCp(x);return +x.hullMax||+(e&&e.hull)||0};
const vehHull=x=>x.hull==null?vehMax(x):Math.max(0,+x.hull||0);
const vehCan=()=>can('vehicleUse')&&!DB.locked;
const vehEdit=()=>(gm()||can('cargoEdit'))&&!DB.locked;
function vehStats(e){if(!e)return [];return [['Skill',e.skill],['Agility',e.agility],['Speed',e.speed],['Range (km)',e.vrange],['Crew',e.crew],['Passengers',e.passengers],['Cargo (t)',e.cargo],['Armour',e.armour],['Fitted',e.equip],['TL',e.tl]].filter(([,v])=>v!==undefined&&v!==null&&v!=='')}
function vehCard(x){const e=vehCp(x),M=vehMax(x),H=vehHull(x),pct=M?Math.max(0,Math.min(100,100*H/M)):0,C=vehCan(),E=vehEdit(),open=VEHV.open[x.id];
 const state=H<=0&&M?'<span class="pill bad">Wrecked</span>':pct<50&&M?'<span class="pill warn">Damaged</span>':'';
 return `<div class="card vehcard"><div class="vehtop"><div><h3>${esc(x.name)}</h3><span class="muted small">${esc(e?e.group||'Vehicle':'Vehicle')}${x.deployed?` · deployed${x.where?': '+esc(x.where):''}`:` · aboard, ${fmt(+x.tons||0)} t`}</span> ${state}</div>
  <div class="acts">${C?`<button class="btn small alt" data-act="vehDeploy" data-id="${esc(x.id)}">${x.deployed?'Bring aboard':'Deploy'}</button>`:''}${E?`<button class="btn small alt" data-act="vehEdit" data-id="${esc(x.id)}">Edit</button><button class="btn small danger" data-act="vehDel" data-id="${esc(x.id)}">Remove</button>`:''}</div></div>
  ${M?`<div class="vehhull"><div class="big">${H} / ${M}</div><span class="muted small">Hull</span><div class="ambar ${H?'':'empty'}"><i style="width:${pct}%"></i><span>${Math.round(pct)}%</span></div>
   ${C?`<div class="row vehadj"><label class="f">By<input type="number" min="1" step="1" value="1" id="vehN-${esc(x.id)}" style="width:80px"></label><button class="btn small danger" data-act="vehDmg" data-id="${esc(x.id)}">Damage</button><button class="btn small" data-act="vehFix" data-id="${esc(x.id)}" ${H>=M?'disabled':''}>Repair</button><button class="btn small alt" data-act="vehFull" data-id="${esc(x.id)}" ${H>=M?'disabled':''}>Fully repaired</button></div>`:''}</div>`:'<p class="muted small">No Hull value. Set one with Edit.</p>'}
  ${e?`<dl class="kv vehkv">${vehStats(e).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(String(v))}</dd>`).join('')}</dl>`:''}
  ${x.notes?`<p class="small"><b>Notes:</b> ${esc(x.notes)}</p>`:''}
  ${e&&e.desc?`<button class="linkbtn small" data-act="vehMore" data-id="${esc(x.id)}">${open?'Hide details \u25b4':'Details \u25be'}</button>${open?`<p class="small">${esc(e.desc)}</p>`:''}`:''}</div>`}
page('vehicles','Vehicles',()=>{const L=vehList(),aboard=L.filter(x=>!x.deployed),dep=L.filter(x=>x.deployed),all=cpAll().filter(e=>e.cat==='vehicle');
 view('vehicles',head('Vehicles','Every vehicle and large drone the crew owns, with its stats and Hull. Vehicles aboard take cargo space; deployed ones are off the ship and don\u2019t. Buy more in Galaxy \u2192 Shops \u2192 Dock & Garage.')+`
 <div class="row vehsum"><span class="pill">${L.length} owned</span><span class="pill">${aboard.length} aboard (${fmt(aboard.reduce((a,x)=>a+(+x.tons||0),0))} t)</span><span class="pill">${dep.length} deployed</span></div>
 ${L.length?`<div class="vehgrid">${[...aboard,...dep].map(vehCard).join('')}</div>`:'<p class="empty">The crew owns no vehicles yet.</p>'}
 ${vehEdit()?`<details class="card"><summary>Add a vehicle the crew already owns</summary><p class="muted small">For vehicles gained without buying: loot, salvage, a gift. Shop purchases appear here by themselves.</p><div class="row"><label class="f grow">Vehicle<input id="vehAddQ" list="vehAddL" placeholder="Start typing a name"><datalist id="vehAddL">${all.map(e=>`<option value="${esc(e.name)}">`).join('')}</datalist></label><label class="f">Where<select id="vehAddW"><option value="aboard">Aboard the ship</option><option value="deployed">Deployed</option></select></label><button class="btn" data-act="vehAdd">Add</button></div></details>`:''}`)},{acts:{
 vehMore(b){VEHV.open[b.dataset.id]=!VEHV.open[b.dataset.id];render()},
 vehDmg(b){if(!vehCan())return;const x=vehList().find(v=>v.id===b.dataset.id);if(!x)return;const n=Math.max(1,Math.round(+($('vehN-'+x.id)||{}).value||1)),was=vehHull(x);x.hull=Math.max(0,was-n);commit(`${x.name}: Hull ${was} \u2192 ${x.hull}${x.hull===0?' (wrecked)':''}`)},
 vehFix(b){if(!vehCan())return;const x=vehList().find(v=>v.id===b.dataset.id);if(!x)return;const n=Math.max(1,Math.round(+($('vehN-'+x.id)||{}).value||1)),was=vehHull(x);x.hull=Math.min(vehMax(x),was+n);commit(`${x.name}: repaired, Hull ${was} \u2192 ${x.hull}`)},
 vehFull(b){if(!vehCan())return;const x=vehList().find(v=>v.id===b.dataset.id);if(!x)return;x.hull=vehMax(x);commit(`${x.name}: fully repaired`)},
 async vehDeploy(b){if(!vehCan())return;const x=vehList().find(v=>v.id===b.dataset.id);if(!x)return;
  if(x.deployed){if((+x.tons||0)>cargoFree())return toast(`It needs ${fmt(+x.tons||0)} t of cargo space; ${fmt(cargoFree())} t is free.`);x.deployed=false;x.where='';commit(`${x.name} brought aboard`);return}
  const v=await dialog('Deploy '+x.name,`<label class="f">Where is it? <span class="muted small">(optional)</span><input id="vehW" maxlength="80" placeholder="e.g. Teyara, landing zone B"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Deploy',value:()=>$('vehW').value.trim()}]);if(v==null)return;x.deployed=true;x.where=v;commit(`${x.name} deployed${v?' at '+v:''}`)},
 async vehEdit(b){if(!vehEdit())return;const x=vehList().find(v=>v.id===b.dataset.id);if(!x)return;
  const v=await dialog('Edit '+x.name,`<div class="form"><label>Name<input id="veN" maxlength="80" value="${esc(x.name)}"></label><div class="two"><label>Cargo space (t)<input id="veT" type="number" min="0" step=".1" value="${+x.tons||0}"></label><label>Hull maximum<input id="veM" type="number" min="0" step="1" value="${vehMax(x)}"></label></div><label>Notes<textarea id="veX" maxlength="500">${esc(x.notes||'')}</textarea></label></div>`,[{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>({n:$('veN').value.trim(),t:Math.max(0,+$('veT').value||0),m:Math.max(0,Math.round(+$('veM').value||0)),x:$('veX').value.trim()})}]);
  if(!v)return;const e=vehCp(x);x.name=v.n||x.name;x.tons=v.t;if(e&&+e.hull===v.m)delete x.hullMax;else x.hullMax=v.m;if(x.hull!=null)x.hull=Math.min(x.hull,v.m);x.notes=v.x;commit(`Edited vehicle ${x.name}`)},
 async vehDel(b){if(!vehEdit())return;const x=vehList().find(v=>v.id===b.dataset.id);if(!x||!await confirmDlg('Remove vehicle',`Remove the ${x.name} from the crew\u2019s vehicles (sold, lost or destroyed)?`,'Remove',true))return;DB.items=DB.items.filter(i=>i!==x);commit(`Removed vehicle ${x.name}`)},
 vehAdd(){if(!vehEdit())return;const n=($('vehAddQ').value||'').trim().toLowerCase(),e=cpAll().find(x=>x.cat==='vehicle'&&x.name.toLowerCase()===n);if(!e)return toast('Pick a vehicle from the list.');
  const dep=$('vehAddW').value==='deployed',t=parseFloat(String(e.shipping||'').replace(',',''))||0;if(!dep&&t>cargoFree())return toast(`It needs ${fmt(t)} t of cargo space; ${fmt(cargoFree())} t is free.`);
  DB.items.push({id:uid(),name:e.name,category:'vehicle',tons:t,description:typeof shopStatLine==='function'?shopStatLine(e):'',cp:e.id,deployed:dep});commit(`Added vehicle ${e.name}${dep?' (deployed)':''}`)}}});
