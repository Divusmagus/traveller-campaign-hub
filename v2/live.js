/* Live table tools: shared pointers and drawings on the star chart, and the GM presenting the site.
   Pointers and the GM's view travel as Realtime broadcasts and are never saved. Drawings are saved
   in the shared ship data (live doc) so everyone, including late arrivals, sees the same marks. */
const LIVE={ptrOn:false,lastSend:0,lastMove:0,peers:new Map(),tool:null,color:'#ffcf4a',keep:false,cur:null,
 pres:null,           // GM: {id,forced} while presenting
 follow:null,         // player: {id,forced,paused} while following
 seen:'',             // player: id of a presentation already answered with "Not now"
 viewSent:'',lastView:0,navByLive:false};
const PEN_COLORS=['#ffcf4a','#ff5a64','#5fd6e6','#7ef0a6','#c7a8f2','#ffffff'];
const PEER_COL=['#ffcf4a','#7ef0a6','#ff9f5a','#5fd6e6','#f28ad2','#a8d26b','#ffd6a5','#9ab8ff'];
const DRAW_LIFE=15*60*1000;
const liveOn=()=>typeof online==='function'&&online()&&NET.rt&&NET.chan;
const bsend=(event,payload)=>{if(liveOn()){countMsg();NET.chan.send({type:'broadcast',event,payload}).catch(()=>{})}};
/* An estimate of Realtime messages, counted by every open hub: each message it sends or receives.
   Totals are added into the shared data every few minutes and start again each billing cycle. */
const MSG_QUOTA=2000000;
function cycleKey(d=new Date()){const day=Math.max(1,Math.min(28,+(DB.set&&DB.set.usageDay)||1));let y=d.getFullYear(),m=d.getMonth();if(d.getDate()<day){m--;if(m<0){m=11;y--}}return `${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`}
function countMsg(n=1){LIVE.used=(LIVE.used||0)+n}
function flushUsage(){if(!LIVE.used||!liveOn())return;const k=cycleKey();let U=DB.usage;if(!U||U.cycle!==k)U=DB.usage={cycle:k,count:0};U.count=(+U.count||0)+LIVE.used;LIVE.used=0;persist()}
const usageNow=()=>{const U=DB.usage,k=cycleKey();return (U&&U.cycle===k?+U.count||0:0)+(LIVE.used||0)};
setInterval(flushUsage,5*60*1000);document.addEventListener('visibilitychange',()=>{if(document.hidden)flushUsage()});
const myMark=()=>gm()?'gm':'p'+DB.me;
const hashCol=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return PEER_COL[Math.abs(h)%PEER_COL.length]};
const W2S=(x,y)=>[x*V.s+V.tx,y*V.s+V.ty];
const S2W=p=>[(p.x-V.tx)/V.s,(p.y-V.ty)/V.s];
const DRAW=()=>DB.drawings||(DB.drawings={});
const strokeAlive=d=>d.keep||Date.now()-d.at<DRAW_LIFE;

/* ---------- Realtime: hooked into the campaign channel before it subscribes ---------- */
function liveHooks(ch){
 ch.on('broadcast',{event:'changed'},()=>countMsg()).on('presence',{event:'sync'},()=>countMsg());
 ch.on('broadcast',{event:'ptr'},({payload:p})=>{countMsg();if(!p||!p.tab)return;if(p.off){LIVE.peers.delete(p.tab)}else{const o=LIVE.peers.get(p.tab);LIVE.peers.set(p.tab,{who:p.who,gm:p.gm,tx:p.x,ty:p.y,x:o?o.x:p.x,y:o?o.y:p.y,t:Date.now()})}if(typeof req==='function')req()})
  .on('broadcast',{event:'pview'},({payload:p})=>{countMsg();if(p)followView(p)})
  .on('broadcast',{event:'present'},({payload:p})=>{countMsg();if(p)presentChanged(p)})}

/* ---------- shared pointers ---------- */
function setPtr(on){LIVE.ptrOn=!!(on&&liveOn());const b=$('ptrBtn');if(b)b.setAttribute('aria-pressed',LIVE.ptrOn);if(!LIVE.ptrOn)bsend('ptr',{tab:NET.tab,off:true});else LIVE.lastMove=Date.now()}
/* up to 20 updates a second, and always the final resting place */
let ptrPend=null,ptrTimer=0;
function ptrFlush(){ptrTimer=0;if(!ptrPend||!ptrLive())return;LIVE.lastSend=Date.now();bsend('ptr',ptrPend);ptrPend=null}
const ptrLive=()=>LIVE.ptrOn||LIVE.held;
function ptrMove(e){if(!ptrLive()||current!=='chart'||!liveOn())return;const now=Date.now();LIVE.lastMove=now;
 const r=cv.getBoundingClientRect(),[x,y]=S2W({x:e.clientX-r.left,y:e.clientY-r.top});ptrPend={tab:NET.tab,who:whoAmI(),gm:gm(),x:Math.round(x*10)/10,y:Math.round(y*10)/10};
 const wait=50-(now-LIVE.lastSend);if(wait<=0){clearTimeout(ptrTimer);ptrFlush()}else if(!ptrTimer)ptrTimer=setTimeout(ptrFlush,wait)}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&LIVE.ptrOn){setPtr(false);toast('Pointer sharing switched off while the hub is in the background.')}});
setInterval(()=>{if(LIVE.ptrOn&&Date.now()-LIVE.lastMove>10*60*1000){setPtr(false);toast('Pointer sharing switched off after 10 minutes without movement.')}
 const now=Date.now();let gone=false;for(const [k,p] of LIVE.peers)if(now-p.t>20000){LIVE.peers.delete(k);gone=true}if(gone&&typeof req==='function')req()},5000);

/* ---------- drawing ---------- */
function setTool(t){LIVE.tool=LIVE.tool===t&&t!=='pen'?null:t;renderDrawBar()}
function renderDrawBar(){const bar=$('drawBar'),b=$('drawBtn');if(!bar)return;const on=LIVE.tool!=null;b.setAttribute('aria-pressed',on);bar.hidden=!on;if(!on)return;
 const mine=Object.values(DRAW()).filter(d=>d.by===myMark()&&strokeAlive(d)).length,all=Object.values(DRAW()).filter(strokeAlive).length;
 bar.innerHTML=`<div class="dtools" role="group" aria-label="Drawing tool">${[['pen','Pen'],['arrow','Arrow'],['circle','Circle'],['erase','Eraser']].map(([k,l])=>`<button data-dt="${k}" aria-pressed="${LIVE.tool===k}">${l}</button>`).join('')}</div>
 <div class="dcols" role="group" aria-label="Colour">${PEN_COLORS.map(c=>`<button data-dc="${c}" aria-pressed="${LIVE.color===c}" style="--c:${c}" aria-label="Colour ${c}"></button>`).join('')}</div>
 <label class="check"><input type="checkbox" id="dKeep" ${LIVE.keep?'checked':''}> Keep (otherwise fades after 15 min)</label>
 <div class="dacts"><button data-dx="mine" ${mine?'':'disabled'}>Clear mine (${mine})</button>${gm()?`<button data-dx="all" class="danger" ${all?'':'disabled'}>Clear all drawings (${all})</button>`:''}<button data-dx="done">Done</button></div>
 ${LIVE.tool==='erase'?`<p class="small muted">Tap or drag over a drawing to erase it${gm()?'.':'. You can erase your own drawings.'}</p>`:''}`}
function canErase(d){return gm()||d.by===myMark()}
function saveStroke(d){const D=DRAW();for(const k in D)if(!strokeAlive(D[k]))delete D[k];D[d.id]=d;persist();renderDrawBar();req()}
function segDist(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?((px-ax)*dx+(py-ay)*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(px-(ax+t*dx),py-(ay+t*dy))}
function strokeHit(d,sx,sy){const P=d.pts.map(([x,y])=>W2S(x,y));if(d.kind==='circle'){const [c,e]=P,r=Math.hypot(e[0]-c[0],e[1]-c[1]);return Math.abs(Math.hypot(sx-c[0],sy-c[1])-r)<10}
 for(let k=1;k<P.length;k++)if(segDist(sx,sy,P[k-1][0],P[k-1][1],P[k][0],P[k][1])<10)return true;return P.length===1&&Math.hypot(sx-P[0][0],sy-P[0][1])<10}
function eraseAt(p){const D=DRAW();let n=0;for(const k in D){const d=D[k];if(strokeAlive(d)&&canErase(d)&&strokeHit(d,p.x,p.y)){delete D[k];n++}}if(n){persist();renderDrawBar();req()}}
const cpos=e=>{const r=cv.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
let drawPtrs=0;
cv.addEventListener('pointerdown',e=>{if(!LIVE.tool||!e.isPrimary||e.button!==0)return;drawPtrs++;if(drawPtrs>1){LIVE.cur=null;return}
 e.stopImmediatePropagation();cv.setPointerCapture(e.pointerId);const p=cpos(e);
 if(LIVE.tool==='erase'){LIVE.cur={erase:true};eraseAt(p);return}
 const w=S2W(p).map(v=>Math.round(v*10)/10);LIVE.cur={id:uid(),kind:LIVE.tool,color:LIVE.color,pts:[w,w],by:myMark(),who:whoAmI(),at:Date.now(),keep:LIVE.keep};req()},true);
cv.addEventListener('pointermove',e=>{if(LIVE.tool&&LIVE.cur&&e.isPrimary){e.stopImmediatePropagation();const p=cpos(e);
  if(LIVE.cur.erase){eraseAt(p);return}const w=S2W(p).map(v=>Math.round(v*10)/10);
  if(LIVE.cur.kind==='pen'){const [lx,ly]=W2S(...LIVE.cur.pts[LIVE.cur.pts.length-1]);if(Math.hypot(p.x-lx,p.y-ly)>=3)LIVE.cur.pts.push(w)}else LIVE.cur.pts[1]=w;req()}
 ptrMove(e)},true);
function endDraw(e){if(!LIVE.tool||e.button!==0&&e.type!=='pointercancel')return;drawPtrs=Math.max(0,drawPtrs-1);const d=LIVE.cur;if(!d||!e.isPrimary)return;e.stopImmediatePropagation();LIVE.cur=null;if(d.erase)return;
 if(d.kind==='pen'&&d.pts.length>2)d.pts.shift();const [a,b]=[W2S(...d.pts[0]),W2S(...d.pts[d.pts.length-1])];if(d.kind!=='pen'&&Math.hypot(a[0]-b[0],a[1]-b[1])<6){req();return}
 if(d.pts.length>400)d.pts=d.pts.filter((_,k)=>k%Math.ceil(d.pts.length/400)===0);saveStroke(d)}
cv.addEventListener('pointerup',endDraw,true);cv.addEventListener('pointercancel',endDraw,true);
cv.addEventListener('pointerleave',()=>{if(LIVE.ptrOn){clearTimeout(ptrTimer);ptrTimer=0;ptrPend=null;bsend('ptr',{tab:NET.tab,off:true})}});

/* ---------- drawn on top of the chart every frame ---------- */
function drawShape(g,d,alpha){const P=d.pts.map(([x,y])=>W2S(x,y));g.globalAlpha=alpha;g.strokeStyle=d.color;g.lineWidth=3;g.lineCap='round';g.lineJoin='round';g.shadowColor='rgba(0,0,0,.8)';g.shadowBlur=4;g.beginPath();
 if(d.kind==='circle'){const [c,e]=P;g.arc(c[0],c[1],Math.hypot(e[0]-c[0],e[1]-c[1]),0,7)}
 else{P.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));if(d.kind==='arrow'&&P.length>1){const [a,b]=[P[0],P[P.length-1]],ang=Math.atan2(b[1]-a[1],b[0]-a[0]);for(const s of [-1,1]){g.moveTo(b[0],b[1]);g.lineTo(b[0]-14*Math.cos(ang+s*.45),b[1]-14*Math.sin(ang+s*.45))}}}
 g.stroke();g.shadowBlur=0;g.globalAlpha=1}
function drawLive(g,s,t){const now=Date.now();
 if(hexMenu){g.save();g.translate(V.tx,V.ty);g.scale(V.s,V.s);const hp=new Path2D();addHex(hp,hexMenu.i);g.fillStyle='rgba(124,240,255,.14)';g.fill(hp);g.strokeStyle='#7cf0ff';g.lineWidth=2.5/V.s;g.stroke(hp);g.restore()}
 for(const d of Object.values(DRAW())){if(!strokeAlive(d))continue;const left=d.keep?1:Math.min(1,(DRAW_LIFE-(now-d.at))/(2*60*1000));drawShape(g,d,Math.max(.15,left))}
 if(LIVE.cur&&!LIVE.cur.erase)drawShape(g,LIVE.cur,1);
 g.font="700 13px 'Barlow Condensed',sans-serif";g.textBaseline='middle';g.textAlign='left';
 for(const p of LIVE.peers.values()){p.x+=(p.tx-p.x)*.45;p.y+=(p.ty-p.y)*.45;const [x,y]=W2S(p.x,p.y),c=p.gm?'#c7a8f2':hashCol(p.who);
  g.fillStyle=c;g.strokeStyle='rgba(2,5,9,.9)';g.lineWidth=1.5;g.beginPath();g.moveTo(x,y);g.lineTo(x+4,y+15);g.lineTo(x+7.5,y+9.5);g.lineTo(x+14,y+9);g.closePath();g.fill();g.stroke();
  const w=g.measureText(p.who).width;g.fillStyle='rgba(6,12,18,.85)';g.fillRect(x+14,y+12,w+10,18);g.fillStyle=c;g.fillText(p.who,x+19,y+21)}
 if(LIVE.pres&&current==='chart')sendView()}
const liveBusy=()=>LIVE.peers.size>0||LIVE.cur!=null;

/* ---------- presenting (GM) and following (players) ---------- */
function presState(){if(!liveOn())return null;for(const arr of Object.values(NET.chan.presenceState()))for(const p of arr)if(p.gm&&p.pres)return p;return null}
function viewNow(){return current==='chart'&&vw?{wx:Math.round((vw/2-V.tx)/V.s),wy:Math.round((vh/2-V.ty)/V.s),ww:Math.round(vw/V.s),wh:Math.round(vh/V.s)}:null}
function sendView(){const v=viewNow();if(!v)return;const k=JSON.stringify(v),now=Date.now();if(k===LIVE.viewSent||now-LIVE.lastView<300)return;LIVE.viewSent=k;LIVE.lastView=now;bsend('pview',{id:LIVE.pres.id,page:current,view:v})}
function startPresenting(forced){if(!gm())return;if(!liveOn())return liveMissing('Presenting');LIVE.pres={id:uid(),forced:!!forced};LIVE.viewSent='';track();
 bsend('present',{id:LIVE.pres.id,on:true,forced:!!forced,page:current,view:viewNow()});renderPresBar();toast(forced?'Everyone online now follows you.':'Everyone online has been invited to follow you.')}
function stopPresenting(){if(!LIVE.pres)return;bsend('present',{id:LIVE.pres.id,on:false});LIVE.pres=null;track();renderPresBar()}
function presentChanged(p){if(gm())return;
 if(!p.on){if(LIVE.follow&&LIVE.follow.id===p.id){LIVE.follow=null;toast('The GM has stopped presenting.')}LIVE.invite=null;LIVE.seen='';renderPresBar();return}
 if(p.forced){LIVE.follow={id:p.id,forced:true,paused:false};followView(p)}
 else if(!LIVE.follow||LIVE.follow.id!==p.id){LIVE.follow=null;LIVE.invite={id:p.id,page:p.page,view:p.view}}
 renderPresBar()}
function followView(p){const f=LIVE.follow;if(!f||f.id!==p.id||f.paused||gm())return;LIVE.lastGM=p;
 if(p.page&&p.page!==current&&PAGES[p.page]&&!PAGES[p.page].gm){LIVE.navByLive=true;go(p.page)}
 const v=p.view;if(v&&p.page==='chart'){const apply=()=>{if(!vw)return;const s=clamp(Math.min(vw/v.ww,vh/v.wh),minS(),maxS);fly={t0:performance.now(),from:{...V},to:{s,tx:vw/2-v.wx*s,ty:vh/2-v.wy*s}};staticDirty=true;req()};requestAnimationFrame(apply)}}
function liveOnShow(){const id=current;if(gm()){if(LIVE.pres){LIVE.viewSent='';bsend('pview',{id:LIVE.pres.id,page:id,view:viewNow()})}track();return}
 track();const f=LIVE.follow;if(!f)return;if(LIVE.navByLive){LIVE.navByLive=false;return}
 const gp=LIVE.lastGM&&LIVE.lastGM.page;if(!gp||gp===id)return;
 if(f.forced){LIVE.navByLive=true;setTimeout(()=>{go(gp);toast('The GM has everyone following for now.')},0)}else{f.paused=true;renderPresBar()}}
function renderPresBar(){let bar=$('presBar');if(!bar){bar=document.createElement('div');bar.id='presBar';bar.className='presbar';bar.hidden=true;const s=$('setupBar');s.parentNode.insertBefore(bar,s.nextSibling)}
 const pb=$('presBtn');if(pb){pb.hidden=!(gm()&&liveOn());pb.textContent=LIVE.pres?'Stop presenting':'Present';pb.classList.toggle('on',!!LIVE.pres)}
 let h='';
 if(gm()){if(LIVE.pres)h=`<span class="blip red"></span><b>${LIVE.pres.forced?'Everyone is following you':'You are presenting'}</b><span class="muted">Players${LIVE.pres.forced?'':' who follow'} see the page you open${current==='chart'?' and where you move the map':''}.</span>${LIVE.pres.forced?'':'<button data-pr="force">Bring everyone now</button>'}<button data-pr="stop" class="danger">Stop presenting</button>`}
 else{const f=LIVE.follow;
  if(f&&f.forced)h=`<span class="blip red"></span><b>The GM is showing everyone around</b><span class="muted">Your screen follows the GM until they stop.</span>`;
  else if(f&&f.paused)h=`<span class="blip"></span><b>Following paused</b><span class="muted">You moved away from the GM.</span><button data-pr="rejoin">Rejoin the GM</button><button data-pr="unfollow" class="alt">Stop following</button>`;
  else if(f)h=`<span class="blip"></span><b>Following the GM</b><button data-pr="unfollow" class="alt">Stop following</button>`;
  else if(LIVE.invite&&LIVE.invite.id!==LIVE.seen)h=`<span class="blip"></span><b>The GM is presenting</b><button data-pr="follow">Follow</button><button data-pr="later" class="alt">Not now</button>`;
  else if(presState()&&LIVE.seen)h=`<span class="muted">The GM is presenting.</span><button data-pr="follow" class="alt">Follow</button>`}
 bar.innerHTML=h;bar.hidden=!h}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pr]');if(b){const a=b.dataset.pr;
  if(a==='stop')stopPresenting();else if(a==='force'){LIVE.pres.forced=true;track();bsend('present',{id:LIVE.pres.id,on:true,forced:true,page:current,view:viewNow()});renderPresBar()}
  else if(a==='follow'){const inv=LIVE.invite||{},ps=presState();const id=inv.id||(ps&&ps.pres.id);if(!id)return;LIVE.follow={id,forced:false,paused:false};LIVE.seen='';renderPresBar();followView({id,page:(ps&&ps.page)||inv.page,view:inv.view})}
  else if(a==='later'){LIVE.seen=LIVE.invite&&LIVE.invite.id;renderPresBar()}
  else if(a==='unfollow'){LIVE.seen=LIVE.follow&&LIVE.follow.id;LIVE.follow=null;renderPresBar()}
  else if(a==='rejoin'){LIVE.follow.paused=false;renderPresBar();const ps=presState();followView({id:LIVE.follow.id,page:(ps&&ps.page)||(LIVE.lastGM&&LIVE.lastGM.page),view:LIVE.lastGM&&LIVE.lastGM.view})}
  return}
 const dt=e.target.closest('[data-dt]');if(dt){setTool(dt.dataset.dt);return}
 const dc=e.target.closest('[data-dc]');if(dc){LIVE.color=dc.dataset.dc;if(LIVE.tool==='erase')LIVE.tool='pen';renderDrawBar();return}
 const dx=e.target.closest('[data-dx]');if(dx){const a=dx.dataset.dx;
  if(a==='done'){LIVE.tool=null;renderDrawBar()}
  else if(a==='mine'){const D=DRAW();for(const k in D)if(D[k].by===myMark())delete D[k];persist();renderDrawBar();req()}
  else if(a==='all'&&gm())confirmDlg('Clear all drawings','Remove every drawing on the map, for everyone?','Clear all',true).then(ok=>{if(ok){DB.drawings={};commit('Cleared all map drawings')}renderDrawBar();req()})}});
document.addEventListener('change',e=>{if(e.target.id==='dKeep')LIVE.keep=e.target.checked});
/* players who arrive while the GM is presenting: forced presentations pull them in, others get the invitation */
setInterval(()=>{if(gm()||!liveOn())return;const ps=presState();
 if(ps&&ps.pres){LIVE.noPres=0;const f=LIVE.follow;/* catch up after a missed message, using where the GM's presence says they are */
  if(f&&f.id===ps.pres.id&&!f.paused&&ps.page&&(!LIVE.lastGM||LIVE.lastGM.page!==ps.page))followView({id:f.id,page:ps.page,view:null});
  if(ps.pres.forced&&(!LIVE.follow||LIVE.follow.id!==ps.pres.id)){LIVE.follow={id:ps.pres.id,forced:true,paused:false};renderPresBar();followView({id:ps.pres.id,page:ps.page,view:null})}
  else if(!ps.pres.forced&&!LIVE.follow&&(!LIVE.invite||LIVE.invite.id!==ps.pres.id)){LIVE.invite={id:ps.pres.id,page:ps.page,view:null};renderPresBar()}}
 else if(LIVE.follow||LIVE.invite){if(!LIVE.noPres)LIVE.noPres=Date.now();/* a brief drop of the GM's connection does not end following */
  if(Date.now()-LIVE.noPres>30000||!liveOn()&&false){LIVE.follow=null;LIVE.invite=null;LIVE.noPres=0;renderPresBar()}return}LIVE.noPres=0},3000);

/* buttons, and following page changes */
const liveMissing=what=>{if(online()&&NET.client){ensureRealtime(true);toast('The live connection dropped. Reconnecting; try again in a few seconds.')}else toast(what+' needs the online campaign.')};
$('ptrBtn').addEventListener('click',()=>{if(!liveOn())return liveMissing('Sharing your pointer');setPtr(!LIVE.ptrOn);if(LIVE.ptrOn)toast('Your pointer now shows on everyone\'s star chart.')});
$('drawBtn').addEventListener('click',()=>{LIVE.tool=LIVE.tool?null:'pen';renderDrawBar();req()});
$('presBtn').addEventListener('click',async()=>{if(LIVE.pres)return stopPresenting();const v=await dialog('Present to the players','<p>Players see the page you open, and on the star chart, the area you are looking at. They can still scroll and click.</p>',[{label:'Cancel',cls:'alt',value:null},{label:'Invite everyone',cls:'alt',value:'invite'},{label:'Bring everyone now',value:'force'}]);if(v)startPresenting(v==='force')});
const _liveShow=show;show=function(id){_liveShow(id);liveOnShow(id);renderPresBar();if(id!=='chart'&&LIVE.tool){LIVE.tool=null;renderDrawBar()}};

/* ---------- right button: hold to show your pointer, click for a hex menu ---------- */
let rdown=null;
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()});
cv.addEventListener('pointerdown',e=>{if(e.button!==2)return;e.stopImmediatePropagation();closeHexMenu();const p=cpos(e);rdown={x:p.x,y:p.y,t:Date.now(),moved:false};
 if(liveOn()){LIVE.held=true;LIVE.lastSend=0;ptrMove(e)}},true);
cv.addEventListener('pointermove',e=>{if(!rdown)return;const p=cpos(e);if(Math.hypot(p.x-rdown.x,p.y-rdown.y)>6)rdown.moved=true},true);
function endHeld(){if(!LIVE.held)return;LIVE.held=false;clearTimeout(ptrTimer);ptrTimer=0;ptrPend=null;if(!LIVE.ptrOn)bsend('ptr',{tab:NET.tab,off:true})}
window.addEventListener('pointerup',e=>{if(e.button!==2||!rdown)return;const r=rdown;rdown=null;endHeld();if(!r.moved&&Date.now()-r.t<450&&current==='chart')openHexMenu(r)},true);
window.addEventListener('blur',()=>{rdown=null;endHeld()});

let hexMenu=null;
function closeHexMenu(){if(hexMenu){hexMenu.el.remove();hexMenu=null;req()}}
function openHexMenu(p){const i=hexAt((p.x-V.tx)/V.s,(p.y-V.ty)/V.s);if(i<0||!inArea(i))return;closeHexMenu();
 const y=SBH.get(i),G=gmOK(),t=T(i),d=hexDist(i,DB.ship),mine=y&&(y.rev||gm());
 const name=mine?y.name:'Hex '+hexCode(i),k=reg[i]||0;
 const items=[['details',mine?'World details':'Hex details']];
 if(i!==DB.ship){items.push(['route','Plot route here']);if(d<=maxHop())items.push(['plan','Plan a jump here'])}
 if(G){items.push(['sep']);
  if(y){items.push(['edit','Edit world'],['rev',y.rev?'Hide from players':'Reveal to players'])}else items.push(['addrand','Add random world here'],['addsys','Add a world here…']);
  if(i!==DB.ship)items.push(['ship','Move ship here']);items.push(['pinhere','Pin a mission here'],['sep'],['terr','Territory'])}
 const el=document.createElement('div');el.className='hexmenu';el.setAttribute('role','menu');
 el.innerHTML=`<div class="hmh"><b>${esc(name)}</b><small>Hex ${hexCode(i)} · ${esc(t.name)}${i===DB.ship?' · your ship':d?` · ${d} pc away`:''}</small></div>`+items.map(([a,l])=>a==='sep'?'<hr>':a==='terr'?`<label class="hmt">Territory<select data-hm="terr">${DB.terr.map((x,n)=>`<option value="${n}" ${n===k?'selected':''}>${esc(n===0?'Unclaimed':x.name)}</option>`).join('')}</select></label>`:`<button role="menuitem" data-hm="${a}">${l}</button>`).join('');
 wrap.appendChild(el);const w=el.offsetWidth,h=el.offsetHeight;el.style.left=Math.max(6,Math.min(vw-w-6,p.x+8))+'px';el.style.top=Math.max(6,Math.min(vh-h-6,p.y+8))+'px';
 hexMenu={el,i,y};req();const f=el.querySelector('button');if(f)f.focus({preventScroll:true})}
function hexAct(a,el){const m=hexMenu;if(!m)return;const {i,y}=m;
 if(a==='terr'){if(!gmOK())return;const v=+el.value,old=reg[i]||0;if(v===old)return;undoStack.push(reg.slice());if(undoStack.length>25)undoStack.shift();reg[i]=v;rebuildTerritory();closeHexMenu();commit(`Set hex ${hexCode(i)} to ${v?DB.terr[v].name:'unclaimed space'}`);return}
 closeHexMenu();sel=y?{type:'sys',y}:{type:'hex',i};
 if(a==='details'){y&&(y.rev||gm())?showSys(y):showHex(i);return}
 if(a==='route'){route=plotRoute(y||{i,name:'Hex '+hexCode(i)});y&&(y.rev||gm())?showSys(y):showHex(i);return}
 if(a==='plan'){DB.travel.dest=i;persist();go('travel');return}
 const f=PACT[a];if(f)f({dataset:{hex:i}})}
document.addEventListener('click',e=>{if(!hexMenu)return;const b=e.target.closest('[data-hm]');if(b&&b.tagName==='BUTTON'){hexAct(b.dataset.hm,b);return}if(!e.target.closest('.hexmenu'))closeHexMenu()},true);
document.addEventListener('change',e=>{const s=e.target.closest('[data-hm]');if(s&&s.tagName==='SELECT')hexAct('terr',s)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeHexMenu()});
cv.addEventListener('wheel',()=>closeHexMenu(),{passive:true});
cv.addEventListener('pointerdown',e=>{if(e.button!==2)closeHexMenu()},true);
