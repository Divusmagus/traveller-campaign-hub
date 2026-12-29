/* Ship ammunition, shown as the Ammunition section of Ship Systems: what each fitted weapon has loaded (part.ammo =
   {ammoId: rounds}) and what is in the ship's magazine (DB.ammoStore = {ammoId: rounds}).
   Ammunition types are ship parts entries with type 'ammo' (built in from the Homebrew Equipment doc, plus any the GM
   adds or imports): ammoKind, per (rounds per purchase), tonsEach (cargo per round in the magazine), noSale.
   A weapon's ammo kind and capacity come from its ammoKind and ammoMax, or are guessed from its name.
   The Roll20 sheet link is still to come. */
const AMMO_KINDS={missile:'Missiles',torpedo:'Torpedoes',railgun:'Railgun slugs',gatling:'Gatling rounds',rod:'Tungsten rods',cluster:'Cluster pods',droppod:'Drop pods',other:'Other'};
const AMMO_GUESS=[[/railgun/i,'railgun',10],[/gatling/i,'gatling',20],[/missile/i,'missile',12],[/torpedo/i,'torpedo',3],[/rod launcher/i,'rod',10],[/cluster/i,'cluster',6],[/drop pod bay/i,'droppod',4]];
function ammoOf(p){if(!p||p.ammoKind==='none')return null;if(p.ammoKind&&+p.ammoMax>0)return {kind:p.ammoKind,max:+p.ammoMax};const g=AMMO_GUESS.find(x=>x[0].test(p.name||''));return g?{kind:g[1],max:g[2]}:null}
const ammoTypes=()=>shopParts().filter(p=>p.type==='ammo');
const ammoType=id=>ammoTypes().find(a=>a.id===id);
const ammoStore=()=>DB.ammoStore&&typeof DB.ammoStore==='object'&&!Array.isArray(DB.ammoStore)?DB.ammoStore:(DB.ammoStore={});
const ammoTons=()=>Object.entries(ammoStore()).reduce((t,[id,n])=>t+(+n||0)*(+(ammoType(id)||{}).tonsEach||0),0);
const ammoLoaded=p=>Object.values(p&&p.ammo||{}).reduce((a,n)=>a+(+n||0),0);
const ammoName=id=>(ammoType(id)||{}).name||id;
const ammoCan=()=>can('ammoUse')&&!DB.locked;
const ammoGM=()=>gm()||can('systemsEdit');
const ammoWeapons=()=>LO().slots.filter(s=>s.part&&ammoOf(s.part));
function ammoSub(){const W=ammoWeapons();if(!W.length)return 'no weapons use it';const e=W.filter(s=>ammoLoaded(s.part)===0).length,m=Object.values(ammoStore()).reduce((a,n)=>a+(+n||0),0);return `${W.length} weapon${W.length===1?'':'s'}${e?` · ${e} empty`:''} · ${m} in the magazine`}
function ammoHTML(){const E=ammoCan(),G=ammoGM(),W=ammoWeapons(),st=ammoStore();
 const rows=W.map(s=>{const p=s.part,a=ammoOf(p),n=ammoLoaded(p),pct=a.max?100*n/a.max:0;
  return `<div class="amrow"><div class="amname"><b>${esc(p.name)}</b> <span class="muted small">${esc(AMMO_KINDS[a.kind]||a.kind)} · holds ${a.max}</span></div>
   <div class="ambar ${n?'':'empty'}"><i style="width:${Math.min(100,pct)}%"></i><span>${n} / ${a.max}</span></div>
   <div class="amload">${Object.entries(p.ammo||{}).filter(([,k])=>k>0).map(([id,k])=>`<span class="pill">${esc(ammoName(id))}: ${k}${E?` <button class="linkbtn" data-act="amFire" data-s="${esc(s.id)}" data-a="${esc(id)}" title="Fire one">fire</button>`:''}</span>`).join(' ')||'<span class="muted small">Empty</span>'}</div>
   <div class="acts">${E?`<button class="btn small" data-act="amReload" data-s="${esc(s.id)}" ${n>=a.max?'disabled':''}>Reload</button><button class="btn small alt" data-act="amUnload" data-s="${esc(s.id)}" ${n?'':'disabled'}>Unload</button>`:''}${G?`<button class="btn small alt" data-act="amSetup" data-s="${esc(s.id)}">Set up</button>`:''}</div></div>`}).join('');
 const store=Object.entries(st).filter(([,n])=>n>0),tons=ammoTons();
 return `<p class="muted small">What each weapon has loaded, and what is in the ship\u2019s magazine. Ammunition is bought in Galaxy \u2192 Shops \u2192 Dock & Garage, and weapons fire it from Ship \u2192 Rolls. Torpedoes in the magazine take cargo space (9 to a ton). The Roll20 link comes later.</p>
  ${rows||'<p class="empty">No fitted weapon uses ammunition.</p>'}
  <h4>Magazine${tons?` <span class="muted small">${fmt(Math.round(tons*100)/100)} t of cargo</span>`:''}</h4>${store.length?`<div class="scroll"><table class="amstore"><thead><tr><th>Ammunition</th><th class="n">Rounds</th><th class="n">Cargo</th><th></th></tr></thead><tbody>${store.map(([id,n])=>{const t=ammoType(id);return `<tr><td>${esc(ammoName(id))} <span class="muted small">${esc(AMMO_KINDS[(t||{}).ammoKind]||'')}</span></td><td class="n">${n}</td><td class="n">${t&&t.tonsEach?fmt(Math.round(n*t.tonsEach*100)/100)+' t':'\u2014'}</td><td class="n">${G?`<button class="btn small alt" data-act="amAdj" data-a="${esc(id)}">Adjust</button>`:''}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="muted small">Empty.</p>'}
  ${G?`<div class="acts"><button class="btn alt small" data-act="amAdj">Add to the magazine</button></div>`:''}`}
const AMMO_ACTS={
 amFire(b){if(!ammoCan())return;const s=LO().slots.find(x=>x.id===b.dataset.s),p=s&&s.part,a=b.dataset.a;if(!p||!(p.ammo&&p.ammo[a]>0))return;p.ammo[a]--;if(!p.ammo[a])delete p.ammo[a];commit(`${p.name} fired: ${ammoName(a)} (${ammoLoaded(p)} left)`,true)},
 async amReload(b){if(!ammoCan())return;const s=LO().slots.find(x=>x.id===b.dataset.s),p=s&&s.part,a=ammoOf(p);if(!a)return;const st=ammoStore(),space=a.max-ammoLoaded(p);if(space<=0)return toast('Already full.');
  const have=Object.entries(st).filter(([id,n])=>n>0&&((ammoType(id)||{}).ammoKind||'other')===a.kind),G=gm();
  if(!have.length&&!G)return toast(`Nothing in the magazine for the ${p.name}. Buy some at the Dock & Garage.`);
  const opts=[...have.map(([id,n])=>`<option value="${esc(id)}">${esc(ammoName(id))} (${n} in the magazine)</option>`),...(G?ammoTypes().filter(t=>t.ammoKind===a.kind).map(t=>`<option value="free:${esc(t.id)}">${esc(t.name)}: GM, free (not from the magazine)</option>`):[])];
  if(!opts.length)return toast('No ammunition of this kind exists yet. Add one in GM Settings \u2192 Shops.');
  const v=await dialog('Reload '+p.name,`<p>${space} of ${a.max} free.</p><label class="f">Load<select id="amT">${opts.join('')}</select></label><label class="f">How many<input id="amN" type="number" min="1" max="${space}" step="1" value="${space}"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Load',value:()=>({t:$('amT').value,n:Math.round(+$('amN').value||0)})}]);
  if(!v||v.n<1)return;const free=v.t.startsWith('free:'),id=free?v.t.slice(5):v.t,n=Math.min(v.n,space,free?space:(+st[id]||0));if(n<1)return;
  if(!free){st[id]-=n;if(!st[id])delete st[id]}p.ammo=p.ammo||{};p.ammo[id]=(+p.ammo[id]||0)+n;commit(`Loaded ${n} ${ammoName(id)} into the ${p.name}${free?' (GM, free)':''}`)},
 amUnload(b){if(!ammoCan())return;const s=LO().slots.find(x=>x.id===b.dataset.s),p=s&&s.part;if(!p||!ammoLoaded(p))return;const st=ammoStore();for(const [id,n] of Object.entries(p.ammo))if(n>0)st[id]=(+st[id]||0)+n;p.ammo={};commit(`Unloaded the ${p.name} into the magazine`)},
 async amSetup(b){if(!ammoGM())return;const s=LO().slots.find(x=>x.id===b.dataset.s),p=s&&s.part;if(!p)return;const a=ammoOf(p)||{kind:'missile',max:12};
  const v=await dialog('Ammunition for '+p.name,`<label class="f">Uses<select id="amK"><option value="none">No ammunition (energy weapon)</option>${Object.entries(AMMO_KINDS).map(([k,l])=>`<option value="${k}" ${k===a.kind?'selected':''}>${l}</option>`).join('')}</select></label><label class="f">Holds<input id="amM" type="number" min="1" step="1" value="${a.max}"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>({k:$('amK').value,m:Math.max(1,Math.round(+$('amM').value||1))})}]);
  if(!v)return;p.ammoKind=v.k;p.ammoMax=v.m;commit(`${p.name}: ${v.k==='none'?'uses no ammunition':`holds ${v.m} ${AMMO_KINDS[v.k].toLowerCase()}`}`)},
 async amAdj(b){if(!ammoGM())return;const st=ammoStore(),id0=b.dataset.a||'',T=ammoTypes();if(!T.length)return toast('No ammunition types yet.');
  const v=await dialog(id0?'Adjust '+ammoName(id0):'Add to the magazine',`<label class="f">Ammunition<select id="amT" ${id0?'disabled':''}>${T.map(t=>`<option value="${esc(t.id)}" ${t.id===id0?'selected':''}>${esc(t.name)}</option>`).join('')}</select></label><label class="f">Rounds in the magazine<input id="amN" type="number" min="0" step="1" value="${+st[id0||T[0].id]||0}"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>({id:id0||$('amT').value,n:Math.max(0,Math.round(+$('amN').value||0))})}]);
  if(!v)return;if(v.n)st[v.id]=v.n;else delete st[v.id];commit(`Magazine: ${v.n} ${ammoName(v.id)}`)}};
for(const pg of ['cargo','loadout'])if(ACTS[pg])Object.assign(ACTS[pg],AMMO_ACTS);
