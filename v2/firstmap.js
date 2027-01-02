/* First campaign stars: adds the real star names from the first campaign's Local Bubble map to the Star Chart.
   Only adds. A star whose name is already on the map is skipped, and no world the GM has made or edited is changed.
   Positions keep each star's direction and distance from Sol on the old map, scaled to fit Human Core Worlds.
   [name, old map x, old map y, star type, gas giant, player note, GM note] — old map is 1932 px square, Sol at 965,965. */
const FM_SOL=[965,965];
const FM_STARS=[
 ['Proxima Centauri',930,1003,'M',false,'Red dwarf, the closest star to Sol.',''],
 ['Luhman 16',965,870,'BD',false,'Binary brown dwarfs (A, B).','Pirate-held in the first campaign.'],
 ['Barnard\'s Star',1065,960,'M',false,'Red dwarf.',''],
 ['Wolf 359',825,1055,'M',false,'Red dwarf.',''],
 ['Sirius',873,875,'A',true,'Binary: Sirius A and the white dwarf Sirius B.',''],
 ['WISE 0855',1016,1060,'BD',false,'Brown dwarf.','Pirate-held in the first campaign.'],
 ['Ross 248',824,955,'M',false,'Red dwarf.',''],
 ['YZ Ceti',1058,1022,'M',false,'Red dwarf.',''],
 ['Kapteyn\'s Star',775,960,'M',false,'Red dwarf.',''],
 ['UV Ceti',1102,922,'M',false,'Red dwarf, partner of BL Ceti.',''],
 ['BL Ceti',1108,904,'M',false,'Red dwarf, partner of UV Ceti.',''],
 ['Wolf 1061',827,822,'M',true,'Red dwarf.',''],
 ['Gliese 1',778,1056,'M',false,'Red dwarf.',''],
 ['Epsilon Indi',870,1105,'K',true,'Orange star with two brown dwarf companions (A, B, C).',''],
 ['Procyon',1052,815,'F',true,'Binary: Procyon A and the white dwarf Procyon B.',''],
 ['Van Maanen\'s Star',1060,1150,'A',false,'White dwarf.',''],
 ['DX Cancri',1155,1058,'M',false,'Red dwarf.',''],
 ['Gliese 876',914,1158,'M',true,'Red dwarf.',''],
 ['Altair',1154,818,'A',true,'White main sequence star.',''],
 ['Sigma Draconis',1246,1015,'K',true,'Orange main sequence star.',''],
 ['Delta Pavonis',731,1156,'G',true,'Yellow subgiant.',''],
 ['Chi Draconis',1288,1160,'F',true,'Binary (A, B).',''],
 ['36 Ophiuchi',1012,1255,'K',true,'Triple system (A, B, C).',''],
 ['Xi Ursae Majoris',1343,1107,'G',true,'Binary (A, B).',''],
 ['107 Piscium',1060,1296,'K',true,'Orange main sequence star.',''],
 ['Vega',1344,968,'A',true,'Bright white star.',''],
 ['Pollux',1437,1014,'K',true,'Orange giant.','']];
/* stars the starting map already has: put back where they began if they are missing */
const FM_KEEP=['Sol','Alpha Centauri','Tau Ceti','Epsilon Eridani','61 Cygni','82 Eridani','Beta Hydri','Pi³ Orionis','Chi Orionis'];
const fmKey=s=>String(s||'').toLowerCase().replace(/³/g,'3').replace(/[^a-z0-9]/g,'');
function fmHash(s){let h=2166136261;for(const ch of s){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}

/* works out what would change; nothing is saved here */
function fmPlan(reuse){
 const have=new Map(DB.systems.map(y=>[fmKey(y.name),y])),taken=new Map(DB.systems.map(y=>[y.i,y]));
 const hum=DB.terr.findIndex(t=>t.id==='human'),sol=have.get('sol');
 const plan={add:[],rename:[],restore:[],skip:[],none:[]};
 if(hum<0||!sol){plan.error='The map needs Sol and the Human Core Worlds territory.';return plan}
 /* untouched worlds from the starting map: same name on the same hex, no notes, not lore, nothing added by hand */
 const gen=generateWorlds().systems,seed=new Map(gen.map(y=>[y.i,y.name]));
 const spare=y=>seed.get(y.i)===y.name&&!y.cap&&!y.lore&&!y.kc&&!y.note&&!y.gm&&!y.folder&&!(y.residents||[]).length&&!(y.visits||[]).length&&!(y.tags||[]).length&&reg[y.i]===hum;
 const used=new Set();
 const near=i=>{for(let k=0;k<6;k++){const j=NB[i*6+k];if(j>=0&&taken.has(j))return true}return false};
 function place(tx,ty,inT,allowReuse){let bf=-1,bd=1e12,bfa=-1,bda=1e12;
  for(let i=0;i<N;i++){if(!inT(i)||taken.has(i))continue;const d=(CX[i]-tx)**2+(CY[i]-ty)**2;if(!near(i)){if(d<bd){bd=d;bf=i}}else if(d<bda){bda=d;bfa=i}}
  /* a hex with no world beside it is better, unless it is much further from where the star belongs */
  let best=bf>=0&&(bfa<0||Math.sqrt(bd)<=Math.sqrt(bda)+30)?{i:bf,d:bd}:bfa>=0?{i:bfa,d:bda}:null;
  if(allowReuse){let rw=null,rd=1e12;for(const y of DB.systems){if(used.has(y)||!spare(y))continue;const d=(CX[y.i]-tx)**2+(CY[y.i]-ty)**2;if(d<rd){rd=d;rw=y}}
   if(rw&&(!best||Math.sqrt(rd)<=Math.sqrt(best.d)+22))return {reuse:rw}}
  return best}
 /* the starting map's own real stars */
 for(const name of FM_KEEP){if(have.has(fmKey(name))){plan.skip.push(name);continue}const g=gen.find(y=>y.name===name);if(!g)continue;
  const t=reg[g.i],p=taken.has(g.i)?place(CX[g.i],CY[g.i],i=>reg[i]===t,false):{i:g.i};if(!p){plan.none.push(name);continue}
  const y={...JSON.parse(JSON.stringify(g)),i:p.i};taken.set(p.i,y);plan.restore.push(y)}
 /* the new stars, nearest to Sol first, so the close ones stay close */
 const sx=CX[sol.i],sy=CY[sol.i],inH=i=>reg[i]===hum;
 const edge=a=>{let r=0;for(;r<700;r+=6){const i=hexAt(sx+Math.cos(a)*r,sy+Math.sin(a)*r);if(i<0||!inH(i))break}return r};
 const list=FM_STARS.map(s=>({s,dx:s[1]-FM_SOL[0],dy:s[2]-FM_SOL[1]})).map(o=>({...o,d:Math.hypot(o.dx,o.dy)})).sort((a,b)=>a.d-b.d);
 const dmax=Math.max(...list.map(o=>o.d));
 for(const {s,dx,dy,d} of list){const [name,,,star,gas,note,gmn]=s;if(have.has(fmKey(name))){plan.skip.push(name);continue}
  const a=Math.atan2(dy,dx),r=edge(a)*(.28+.62*d/dmax),p=place(sx+Math.cos(a)*r,sy+Math.sin(a)*r,inH,reuse);
  if(!p){plan.none.push(name);continue}
  if(p.reuse){used.add(p.reuse);plan.rename.push({y:p.reuse,old:p.reuse.name,name,star,gas,note,gmn});continue}
  const rr=mulberry(fmHash(name)),uwp=genUWP(rr,{star,pop:star==='BD'?'random':'inhabited',tech:'high'});
  const y={i:p.i,name,uwp,star,gas,scoop:gas?'normal':'',cap:false,kc:false,lore:true,note,gm:('From the first campaign\'s star map. '+gmn).trim(),rev:true,zone:'',base:'Green',folder:'',
   relation:'friendly',control:DB.terr[hum].species||'Human',primary:'Human',residents:[],disp:0,market:'legal',strategic:'Interior',visits:[],tags:[],tagsOff:[]};
  taken.set(p.i,y);plan.add.push(y)}
 return plan}

function fmApply(plan){
 for(const y of plan.restore)DB.systems.push(y);
 for(const y of plan.add)DB.systems.push(y);
 for(const o of plan.rename){Object.assign(o.y,{name:o.name,star:o.star,gas:o.gas,scoop:o.gas?(o.y.scoop||'normal'):'',lore:true,note:o.note,gm:('From the first campaign\'s star map (was '+o.old+'). '+o.gmn).trim(),rev:true})}
 const n=plan.add.length+plan.rename.length+plan.restore.length;
 if(typeof staticDirty!=='undefined')staticDirty=true;
 commit(`Added ${n} stars from the first campaign's map`);return n}

async function fmDialog(){if(!gmOK())return;let reuse=true;
 const body=()=>{const p=fmPlan(reuse);if(p.error)return {p,html:`<p>${esc(p.error)}</p>`};
  const row=(a,b)=>`<tr><td>${a}</td><td class="muted small">${b}</td></tr>`;
  const html=`<p>Adds the real stars from your first campaign's map to Human Core Worlds. Each keeps its direction and rough distance from Sol, so the stars near Sol stay near Sol. Nothing you added or edited is changed, and stars already on the map are skipped.</p>
  <label class="check"><input type="checkbox" id="fmReuse" ${reuse?'checked':''} onchange="fmReuse(this.checked)"> Give real names to untouched worlds from the starting map instead of adding new ones nearby (keeps Human space from getting crowded)</label>
  <div style="max-height:46vh;overflow:auto;margin-top:8px"><table class="tbl small">
  ${p.rename.map(o=>row(`<b>${esc(o.name)}</b>`,`renames ${esc(o.old)} · hex ${hexCode(o.y.i)}`)).join('')}
  ${p.add.map(y=>row(`<b>${esc(y.name)}</b>`,`new world · hex ${hexCode(y.i)}`)).join('')}
  ${p.restore.map(y=>row(`<b>${esc(y.name)}</b>`,`put back (it was missing) · hex ${hexCode(y.i)}`)).join('')}
  ${p.none.map(n=>row(esc(n),'no room found, add it by hand')).join('')}
  </table></div>
  <p class="muted small">${p.rename.length} renamed, ${p.add.length} new, ${p.restore.length} put back. Already on the map, so skipped: ${esc(p.skip.join(', ')||'none')}.</p>`;return {p,html}};
 let cur=body();
 window.fmReuse=v=>{reuse=v;cur=body();const d=document.querySelector('#dlg .dlgbody');if(d)d.innerHTML=cur.html};
 const ok=await dialog('First campaign stars',`<div class="dlgbody">${cur.html}</div>`,[{label:'Cancel',cls:'alt',value:null},{label:'Add the stars',value:()=>true}]);
 if(!ok||cur.p.error)return;const n=fmApply(cur.p);toast(`Added ${n} stars. Backups keep the map from before.`)}
