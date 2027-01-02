/* The star chart: territories, worlds, ship, mission pins, routes and GM editing. Reads and writes the shared campaign data. */
const L={range:true,front:true,names:true,labels:true,grid:true,missions:true,trail:true,contacts:true,fleets:true};
let CAP=14,route=null,sel=null,painting=false,stroke=null,undoStack=[],editMode=false,placing=null,placingWorld=null,pinHits=[],chartReady=false;
const SBH=new Map();
function indexSystems(){SBH.clear();for(const y of DB.systems)SBH.set(y.i,y)}
const sysAt=i=>SBH.get(i);
const shipHex=()=>DB.ship;
const shipSys=()=>SBH.get(DB.ship);
/* The chart shows only the part of the map that is in use: every territory, the ship and the
   mission pins, plus a margin of a few hexes, so the GM can still paint outward from the edge. */
let AREA={x0:0,y0:0,x1:WORLD,y1:WORLD};
function computeArea(){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const inc=i=>{if(i==null||i<0||i>=N)return;x0=Math.min(x0,CX[i]);x1=Math.max(x1,CX[i]);y0=Math.min(y0,CY[i]);y1=Math.max(y1,CY[i])};
 for(let i=0;i<N;i++)if(reg[i])inc(i);if(typeof DB!=='undefined'&&DB){inc(DB.ship);(DB.missions||[]).forEach(m=>inc(m.hex))}
 if(x0>x1){AREA={x0:0,y0:0,x1:WORLD,y1:WORLD};return}const m=4*H3;AREA={x0:Math.max(0,x0-m),y0:Math.max(0,y0-m),x1:Math.min(WORLD,x1+m),y1:Math.min(WORLD,y1+m)}}
const inArea=i=>i>=0&&CX[i]>=AREA.x0&&CX[i]<=AREA.x1&&CY[i]>=AREA.y0&&CY[i]<=AREA.y1;
const visSystems=()=>(gm()?DB.systems:DB.systems.filter(y=>y.rev)).filter(y=>inArea(y.i));
const visMissions=()=>gm()?DB.missions:DB.missions.filter(m=>m.status==='active'||m.status==='available');
const PIN={active:'#ffc94d',available:'#7fe3f0',completed:'#8a98a3',failed:'#c0646c',hidden:'#9aa6b0'};
const J=()=>DB.set.jump;
const maxReach=()=>DB.set.travelBonus+J();
const maxHop=()=>Math.min(maxReach(),CAP-4+J());
const DN={2:'Simple',4:'Easy',6:'Routine',8:'Average',10:'Difficult',12:'Very Difficult',14:'Formidable',16:'Impossible'};
const diffOf=d=>Math.max(2,2*Math.ceil((4+d-J())/2));
const dLabel=d=>{const r=diffOf(d);return r+'+ '+(DN[r]||'Impossible')};
const placeName=i=>{const y=SBH.get(i);return y&&(gm()||y.rev)?y.name:'Hex '+hexCode(i)};

/* derived geometry */
let autoLabel={},regionPaths=[],outerPath,innerPath,frontPath,fd=new Uint8Array(N),rangePath=null,rangeEdge=null,worldImg=null;
const gridPath=new Path2D();for(let i=0;i<N;i++)addHex(gridPath,i);
function zoneOf(y){if(y.zone)return y.zone;const t=T(y.i);if(t.zone)return t.zone;if(wRel(y)==='hostile'||fd[y.i]<=2)return 'Red';if(fd[y.i]<=4)return 'Amber';return y.base||'Green'}
const grp=i=>T(i).group||'';
function terrLabels(){const out=[];DB.terr.forEach((t,k)=>{if(!t.showLabel)return;const red=t.relation==='hostile';if(t.label)out.push({x:t.label.x,y:t.label.y,t:t.label.text||t.name,size:t.label.size||24,rot:t.label.rot||0,red});else if(autoLabel[k])out.push({...autoLabel[k],red})});return out}
function rebuildTerritory(){computeArea();
 regionPaths=DB.terr.map(()=>new Path2D());for(let i=0;i<N;i++)if(reg[i]&&regionPaths[reg[i]])addHex(regionPaths[reg[i]],i);
 outerPath=new Path2D();innerPath=new Path2D();
 for(let i=0;i<N;i++)for(let k=0;k<6;k++){const j=NB[i*6+k];if(j<i)continue;const a=grp(i),b=grp(j);if(a!==b)addEdge(outerPath,i,k);else if(a&&reg[i]!==reg[j])addEdge(innerPath,i,k)}
 autoLabel={};const acc={};for(let i=0;i<N;i++){const k=reg[i],t=DB.terr[k];if(!k||!t||!t.showLabel||t.label)continue;(acc[k]||(acc[k]=[0,0,0]));acc[k][0]+=CX[i];acc[k][1]+=CY[i];acc[k][2]++}
 for(const k in acc)if(acc[k][2]>=3)autoLabel[k]={x:acc[k][0]/acc[k][2],y:acc[k][1]/acc[k][2]-(DB.terr[k].labelText?Math.min(70,Math.sqrt(acc[k][2])*5):0),t:DB.terr[k].labelText||DB.terr[k].name.replace(/ space$/,''),size:acc[k][2]>60?30:acc[k][2]>25?26:22,rot:0};
 fd=frontDist(reg,hostileK);
 frontPath=new Path2D();for(let i=0;i<N;i++){const t=T(i);if(t.group&&t.relation!=='hostile'&&fd[i]<=3)addHex(frontPath,i)}
 buildWorldImage();staticDirty=true;req()}
function terrChanged(){if(chartReady)rebuildTerritory();else{fd=frontDist(reg,hostileK);computeArea()}}
const brng=mulberry(77);
const nebula=[[400,700,430,'130,16,48',.5],[405,665,110,'220,60,200',.55],[1620,1760,620,'90,40,150',.38],[700,430,520,'60,40,110',.22],[1760,300,520,'30,60,100',.22],[1050,1500,420,'70,30,110',.18],[220,1550,520,'50,20,80',.25],[1300,600,500,'20,50,80',.15]];
const bgStars=Array.from({length:2600},()=>({x:brng()*WORLD,y:brng()*WORLD,r:.6+brng()*brng()*1.6,c:['255,255,255','255,222,205','205,222,255','255,195,232'][(brng()*4)|0],a:.18+brng()*.65}));
function buildWorldImage(){const c=worldImg||document.createElement('canvas');c.width=c.height=WORLD;const w=c.getContext('2d');
 w.fillStyle='#05070c';w.fillRect(0,0,WORLD,WORLD);
 for(const [x,y,r,col,a] of nebula){const g=w.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${col},${a})`);g.addColorStop(1,`rgba(${col},0)`);w.fillStyle=g;w.fillRect(x-r,y-r,r*2,r*2)}
 for(const s of bgStars){w.fillStyle=`rgba(${s.c},${s.a})`;w.fillRect(s.x,s.y,s.r,s.r)}
 DB.terr.forEach((t,k)=>{if(t.fill&&k){w.fillStyle=t.fill;w.fill(regionPaths[k])}});
 /* occupied types: red diagonal stripes over the fill */
 DB.terr.forEach((t,k)=>{if(!k||!t.occupied||!regionPaths[k])return;w.save();w.clip(regionPaths[k]);w.strokeStyle='rgba(228,35,45,.5)';w.lineWidth=2.2;w.beginPath();for(let x=-WORLD;x<WORLD;x+=14){w.moveTo(x,0);w.lineTo(x+WORLD,WORLD)}w.stroke();w.restore()});
 if(L.grid){w.lineWidth=.8;w.strokeStyle='rgba(140,178,198,.13)';w.stroke(gridPath)}
 w.lineJoin=w.lineCap='round';
 for(const [lw,a] of [[30,.045],[19,.07],[11,.11],[6,.2]]){w.lineWidth=lw;w.strokeStyle=`rgba(205,218,228,${a})`;w.stroke(outerPath)}
 w.lineWidth=2.4;w.strokeStyle='rgba(218,230,238,.92)';w.stroke(outerPath);
 w.setLineDash([2.2,5]);w.lineWidth=1.9;w.strokeStyle='rgba(238,242,246,.8)';w.stroke(innerPath);w.setLineDash([]);
 worldImg=c}
let rangeKey='';
function rebuildRange(){const key=DB.ship+':'+maxHop();if(key===rangeKey&&rangePath)return;rangeKey=key;const m=within(DB.ship,maxHop());rangePath=new Path2D();rangeEdge=new Path2D();for(const i of m.keys()){addHex(rangePath,i);for(let k=0;k<6;k++){const j=NB[i*6+k];if(j<0||!m.has(j))addEdge(rangeEdge,i,k)}}req()}

/* view */
const wrap=$('wrap'),cv=$('cv'),ctx=cv.getContext('2d'),sc=document.createElement('canvas'),sx=sc.getContext('2d');
let vw=0,vh=0,dpr=1,V={s:.3,tx:0,ty:0},staticDirty=true,viewReady=false,raf=0,fly=null;
const aw=()=>AREA.x1-AREA.x0,ah=()=>AREA.y1-AREA.y0;
const minS=()=>Math.min(vw/aw(),vh/ah())*.85,maxS=7;
function fit(){const s=Math.min(vw/aw(),vh/ah())*.97;V={s,tx:(vw-aw()*s)/2-AREA.x0*s,ty:(vh-ah()*s)/2-AREA.y0*s};staticDirty=true}
/* zoomed out, the map sits in the middle; zoomed in, it can be dragged only as far as its edges */
function clampView(){V.s=clamp(V.s,minS(),maxS);const s=V.s,w=aw()*s,h=ah()*s;
 V.tx=w<=vw?(vw-w)/2-AREA.x0*s:clamp(V.tx,vw-AREA.x1*s,-AREA.x0*s);V.ty=h<=vh?(vh-h)/2-AREA.y0*s:clamp(V.ty,vh-AREA.y1*s,-AREA.y0*s)}
function zoomAt(x,y,f){const s=clamp(V.s*f,minS(),maxS),wx=(x-V.tx)/V.s,wy=(y-V.ty)/V.s;V.s=s;V.tx=x-wx*s;V.ty=y-wy*s;clampView();staticDirty=true;req()}
const panelSide=()=>!$('panel').hidden&&innerWidth>700,panelBottom=()=>!$('panel').hidden&&innerWidth<=700;
function flyTo(wx,wy,s2){if(!vw)return;const from={...V},to={s:s2,tx:vw/2-wx*s2-(panelSide()?180:0),ty:(panelBottom()?vh*.26:vh/2)-wy*s2};if(RM.matches){V=to;clampView();staticDirty=true;req();return}fly={from,to,t0:performance.now()};req()}
function resize(){const r=wrap.getBoundingClientRect();if(!r.width)return;if(viewReady&&r.width===vw&&r.height===vh&&dpr===Math.min(2,devicePixelRatio||1)){staticDirty=true;req();return}vw=r.width;vh=r.height;dpr=Math.min(2,devicePixelRatio||1);for(const c of [cv,sc]){c.width=Math.round(vw*dpr);c.height=Math.round(vh*dpr)}if(!viewReady){fit();viewReady=true}clampView();staticDirty=true;req()}
new ResizeObserver(resize).observe(wrap);

function drawStatic(){const s=V.s;sx.setTransform(1,0,0,1,0,0);sx.fillStyle='#05070c';sx.fillRect(0,0,sc.width,sc.height);
 sx.setTransform(dpr*s,0,0,dpr*s,dpr*V.tx,dpr*V.ty);sx.save();sx.beginPath();sx.rect(AREA.x0,AREA.y0,aw(),ah());sx.clip();sx.imageSmoothingEnabled=true;sx.drawImage(worldImg,0,0);
 if(s>1.15){if(L.grid){sx.lineWidth=.7/s;sx.strokeStyle='rgba(150,190,210,.16)';sx.stroke(gridPath)}sx.lineWidth=1.6/s;sx.strokeStyle='rgba(225,236,242,.85)';sx.stroke(outerPath)}
 sx.restore();sx.lineWidth=1.2/s;sx.strokeStyle='rgba(53,214,236,.28)';sx.strokeRect(AREA.x0,AREA.y0,aw(),ah());
 if(L.labels){sx.setTransform(dpr,0,0,dpr,0,0);sx.textAlign='center';sx.textBaseline='middle';const fade=clamp(1.45-s*.5,.15,1);
  for(const R of terrLabels()){const {x,y,t,size,rot}=R,px=x*s+V.tx,py=y*s+V.ty,fs=Math.max(size*s,R.red?17:11),lines=String(t).split('\n');
   sx.save();sx.translate(px,py);sx.rotate(rot||0);sx.globalAlpha=R.red?Math.max(fade,.5):fade;sx.font=`${R.red?700:500} ${fs}px Cinzel,Georgia,serif`;
   lines.forEach((ln,k)=>{const yy=(k-(lines.length-1)/2)*fs*1.12;sx.shadowColor=R.red?'rgba(255,30,40,.9)':'rgba(0,0,0,.95)';sx.shadowBlur=R.red?16:7;sx.fillStyle=R.red?'#e4232d':'#eaeff3';sx.fillText(ln,0,yy)});sx.restore()}}
 staticDirty=false}
function frame(t){raf=0;if(current!=='chart'||!vw)return;
 if(fly){const k=Math.min(1,(t-fly.t0)/450),e=1-(1-k)**3;V={s:fly.from.s+(fly.to.s-fly.from.s)*e,tx:fly.from.tx+(fly.to.tx-fly.from.tx)*e,ty:fly.from.ty+(fly.to.ty-fly.from.ty)*e};staticDirty=true;if(k>=1){fly=null;clampView()}}
 if(staticDirty)drawStatic();
 const g=ctx,s=V.s;g.setTransform(1,0,0,1,0,0);g.drawImage(sc,0,0);
 g.setTransform(dpr*s,0,0,dpr*s,dpr*V.tx,dpr*V.ty);
 if(L.front){g.fillStyle=`rgba(255,48,60,${.11+(RM.matches?0:.06*Math.sin(t/650))})`;g.fill(frontPath)}
 if(L.range&&rangePath){g.fillStyle='rgba(95,214,230,.07)';g.fill(rangePath);g.lineWidth=1.6/s;g.strokeStyle='rgba(95,214,230,.8)';g.setLineDash([6/s,4/s]);g.stroke(rangeEdge);g.setLineDash([])}
 if(stroke&&stroke.size){const p=new Path2D();for(const i of stroke.keys())addHex(p,i);const R=DB.terr[+$('paintReg').value]||DB.terr[0];g.fillStyle=!+$('paintReg').value?'rgba(0,0,0,.7)':R.relation==='hostile'?'rgba(220,30,40,.6)':'rgba(120,200,220,.35)';g.fill(p)}
 if(painting&&tSel.size){const p=new Path2D(),e=new Path2D();for(const i of tSel){addHex(p,i);for(let k=0;k<6;k++){const j=NB[i*6+k];if(j<0||!tSel.has(j))addEdge(e,i,k)}}g.fillStyle='rgba(95,214,230,.28)';g.fill(p);g.lineWidth=2.2/s;g.strokeStyle='#9ff1fb';g.stroke(e)}
 if(sel&&sel.type==='hex'){const p=new Path2D();addHex(p,sel.i);g.lineWidth=2/s;g.strokeStyle='#5fd6e6';g.stroke(p)}
 const mv=gest&&gest.type==='move'&&gest.moved&&gest.ghost>=0?gest:null;
 if(mv){const p=new Path2D();addHex(p,mv.ghost);const ok=mv.ghost===mv.sys.i||!SBH.has(mv.ghost);g.fillStyle=ok?'rgba(95,214,230,.25)':'rgba(255,74,85,.3)';g.fill(p);g.lineWidth=2/s;g.strokeStyle=ok?'#5fd6e6':'#ff4a55';g.stroke(p)}
 g.setTransform(dpr,0,0,dpr,0,0);
 const P=i=>[CX[i]*s+V.tx,CY[i]*s+V.ty];
 if(typeof drawExtras==='function')drawExtras(g,P,s,t);
 if(typeof drawFleets==='function')drawFleets(g,P,1,s,gm(),false,'line');
 if(route&&route.path.length>1){g.strokeStyle='#5fd6e6';g.lineWidth=2.2;g.setLineDash([7,5]);g.lineDashOffset=RM.matches?0:-t/28;g.beginPath();route.path.forEach((y,k)=>{const [x,yy]=P(y.i);k?g.lineTo(x,yy):g.moveTo(x,yy)});g.stroke();g.setLineDash([])}
 const k=clamp(Math.sqrt(s/.45),.75,2.3),names=L.names&&s>=1.2,capNames=L.names&&s>=.38,G=gm();
 g.font=`600 ${s>=2?15:13}px 'Barlow Condensed',sans-serif`;g.textBaseline='middle';g.textAlign='left';g.lineJoin='round';
 for(const y of DB.systems){if(!G&&!y.rev)continue;const [px,py]=P(y.i);if(px<-30||py<-20||px>vw+140||py>vh+20)continue;const r=(y.cap?3.4:1.9)*k,z=zoneOf(y),col=STAR_COL[y.star]||'#fff';
  if(s>.5){g.globalAlpha=.22;g.fillStyle=col;g.beginPath();g.arc(px,py,r*2.6,0,7);g.fill();g.globalAlpha=1}
  g.fillStyle=col;g.beginPath();g.arc(px,py,r,0,7);g.fill();
  let ring=r;if(z!=='Green'&&s>.3){ring+=3.2;g.strokeStyle=z==='Red'?'#ff4a55':'#f2b54a';g.lineWidth=1.4;g.beginPath();g.arc(px,py,ring,0,7);g.stroke()}
  if(y.cap){ring+=3.4;g.strokeStyle='rgba(240,245,250,.85)';g.lineWidth=1;g.beginPath();g.arc(px,py,ring,0,7);g.stroke()}
  if(s>.45){wTags(y).slice(0,3).forEach((d,n)=>{const tx=px-ring-4-n*7,ty=py-ring-2;g.fillStyle=d.color||'#f2b54a';g.strokeStyle='rgba(2,5,9,.9)';g.lineWidth=1.2;g.beginPath();g.moveTo(tx,ty-3.5);g.lineTo(tx+3.5,ty);g.lineTo(tx,ty+3.5);g.lineTo(tx-3.5,ty);g.closePath();g.fill();g.stroke()})}
  if(G&&!y.rev){g.strokeStyle='rgba(165,175,185,.75)';g.lineWidth=1;g.setLineDash([2,2]);g.beginPath();g.arc(px,py,ring+2.5,0,7);g.stroke();g.setLineDash([])}
  if(names||(y.cap&&capNames)){g.lineWidth=3.5;g.strokeStyle='rgba(2,5,9,.9)';g.strokeText(y.name,px+ring+5,py);g.fillStyle=y.cap?'#ffffff':'#c9d6df';g.fillText(y.name,px+ring+5,py)}}
 if(route)route.path.slice(1,-1).forEach((y,n)=>{const [x,yy]=P(y.i);g.fillStyle='#0b2a33';g.strokeStyle='#5fd6e6';g.lineWidth=1.4;g.beginPath();g.arc(x,yy-14,8,0,7);g.fill();g.stroke();g.fillStyle='#eaffff';g.textAlign='center';g.font="700 12px 'Barlow Condensed',sans-serif";g.fillText(String(n+1),x,yy-13.5);g.textAlign='left'});
 {const [x,y]=P(DB.ship),pulse=RM.matches?0:(t/1400)%1;g.strokeStyle=`rgba(95,214,230,${.7*(1-pulse)})`;g.lineWidth=1.5;g.beginPath();g.arc(x,y,6+pulse*16,0,7);g.stroke();g.fillStyle='#5fd6e6';g.beginPath();g.moveTo(x-7,y-20);g.lineTo(x+7,y-20);g.lineTo(x,y-9);g.closePath();g.fill();if(s>.3){g.font="700 14px 'Barlow Condensed',sans-serif";g.textAlign='center';g.lineWidth=3.5;g.strokeStyle='rgba(2,5,9,.9)';g.strokeText('Your ship',x,y-30);g.fillStyle='#9ff1fb';g.fillText('Your ship',x,y-30);g.textAlign='left'}}
 pinHits=[];
 if(L.missions){const groups=new Map();for(const m of visMissions()){if(m.hex==null)continue;if(!groups.has(m.hex))groups.set(m.hex,[]);groups.get(m.hex).push(m)}
  for(const [h,arr] of groups){const [bx,by]=P(h);if(bx<-60||by<-20||bx>vw+60||by>vh+60)continue;
   arr.forEach((m,n)=>{const x=bx+(n-(arr.length-1)/2)*17,y=by-10,c=PIN[m.status],hy=y-14;
    g.beginPath();g.moveTo(x,y);g.arc(x,hy,7.5,Math.PI*.75,Math.PI*.25);g.closePath();
    g.fillStyle=m.status==='hidden'?'rgba(20,26,32,.9)':c;g.fill();g.lineWidth=1.6;g.strokeStyle=m.status==='hidden'?c:'rgba(2,5,9,.95)';if(m.status==='hidden')g.setLineDash([2,2]);g.stroke();g.setLineDash([]);
    g.fillStyle=m.status==='hidden'?c:'#0a1218';if(m.priority==='High'){g.font="800 11px 'Barlow Condensed',sans-serif";g.textAlign='center';g.fillText('!',x,hy+.5);g.textAlign='left'}else{g.beginPath();g.arc(x,hy,2.4,0,7);g.fill()}
    if(sel&&sel.type==='mis'&&sel.m===m){g.strokeStyle='#eaffff';g.lineWidth=1.6;g.beginPath();g.arc(x,hy,12,0,7);g.stroke()}
    if(arr.length===1&&s>=1.5){g.font="600 13px 'Barlow Condensed',sans-serif";g.lineWidth=3.5;g.strokeStyle='rgba(2,5,9,.9)';g.strokeText(m.title,x+11,hy);g.fillStyle=c;g.fillText(m.title,x+11,hy)}
    pinHits.push({m,x,y:hy})})}}
 if(typeof drawFleets==='function')drawFleets(g,P,1,s,gm(),false,'icon');
 if(mv){g.globalAlpha=.85;g.fillStyle=STAR_COL[mv.sys.star];g.beginPath();g.arc(mv.px,mv.py,6,0,7);g.fill();g.globalAlpha=1}
 if(sel&&(sel.type==='sys')){const [x,y]=P(sel.y.i);g.strokeStyle='#eaffff';g.lineWidth=1.6;g.beginPath();g.arc(x,y,(sel.y.cap?3.4:1.9)*k+12,0,7);g.stroke()}
 if(typeof drawLive==='function')drawLive(g,s,t);
 if(!RM.matches||fly||(typeof liveBusy==='function'&&liveBusy()))req()}
function req(){if(!raf&&current==='chart')raf=requestAnimationFrame(frame)}

/* routes */
function plotRoute(target){const pool=visSystems().slice();if(!pool.includes(target))pool.push(target);const from=SBH.get(DB.ship)||{i:DB.ship,name:'Your position'};if(!pool.includes(from))pool.push(from);
 const hop=maxHop(),n=pool.length,cost=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),done=new Uint8Array(n),a=pool.indexOf(from),b=pool.indexOf(target);cost[a]=0;
 for(;;){let u=-1,best=Infinity;for(let i=0;i<n;i++)if(!done[i]&&cost[i]<best){best=cost[i];u=i}if(u<0||u===b)break;done[u]=1;for(let v=0;v<n;v++){if(done[v])continue;const d=hexDist(pool[u].i,pool[v].i);if(d<1||d>hop)continue;const c=cost[u]+1000+d+d*d*.001;if(c<cost[v]){cost[v]=c;prev[v]=u}}}
 if(!isFinite(cost[b]))return {to:target,path:[],fail:true};
 const path=[];for(let u=b;u>=0;u=prev[u])path.unshift(pool[u]);let pc=0;for(let k=1;k<path.length;k++)pc+=hexDist(path[k-1].i,path[k].i);
 return {to:target,path,jumps:path.length-1,pc}}
/* the homebrew travel rules, shared with the Travel page */
function legWeeks(d,eff){const S=DB.set,base=d,lo=Math.ceil(base*S.minFactor),hi=Math.max(lo,Math.ceil(base*S.maxFactor)),raw=4+d-S.jump,diff=Math.max(2,2*Math.ceil(raw/2)),e=typeof hardDouble==='function'&&hardDouble(diff,eff)?eff*2:eff;return Math.ceil(Math.min(hi,Math.max(lo,base-e)))}
function journeyCost(legs,eff,crew,sleep){const S=DB.set,ws=legs.map(d=>legWeeks(d,eff)),tw=ws.reduce((a,b)=>a+b,0),pc=legs.reduce((a,b)=>a+b,0),awake=Math.max(0,crew-sleep);
 return {ws,tw,pc,jf:pc*S.jumpFuel+legs.length*jumpBase(),cf:sleep*tw*S.cryoFuel,food:awake*tw*S.foodRate,awake,big:Math.max(0,...legs.map((d,k)=>d*S.jumpFuel+jumpBase()+sleep*ws[k]*S.cryoFuel))}}

/* planet portrait drawn from the UWP */
function drawPlanet(c,p,seed){const g=c.getContext('2d'),W=c.width,cx=W/2,cy=W/2,R=p.size?W*(.2+Math.min(p.size,10)*.022):0,r=mulberry(seed*7+3);g.clearRect(0,0,W,W);
 if(!p.size){for(let k=0;k<70;k++){const a=r()*Math.PI*2,d=W*.22+r()*W*.16;g.fillStyle=`rgba(${150+r()*60|0},${140+r()*50|0},${130+r()*40|0},.9)`;g.beginPath();g.arc(cx+Math.cos(a)*d,cy+Math.sin(a)*d*.45,1+r()*3.2,0,7);g.fill()}return}
 const halo=p.atmo===0?null:p.atmo<=3?'170,190,210':p.atmo>=10?['255,150,60','140,230,90','240,220,80','200,120,255','200,120,255','200,120,255'][p.atmo-10]:[2,4,7,9].includes(p.atmo)?'190,220,140':'110,180,255';
 if(halo){const h=g.createRadialGradient(cx,cy,R*.9,cx,cy,R*1.32);h.addColorStop(0,`rgba(${halo},.55)`);h.addColorStop(1,`rgba(${halo},0)`);g.fillStyle=h;g.fillRect(0,0,W,W)}
 g.save();g.beginPath();g.arc(cx,cy,R,0,7);g.clip();
 const sea=p.atmo>=10?'#5a6a2a':'#1f5f9a',land=!p.atmo?'#8d8a86':p.atmo>=10?'#7a4a2a':p.hydro>=6?'#4f7a3a':'#b08a58',hy=Math.min(p.hydro,10);
 g.fillStyle=hy>=5?sea:land;g.fillRect(0,0,W,W);
 const blobs=hy>=5?Math.round((10-hy)*4):Math.round(hy*4);g.fillStyle=hy>=5?land:sea;
 for(let k=0;k<blobs;k++){g.beginPath();g.arc(cx+(r()-.5)*R*2,cy+(r()-.5)*R*2,R*(.12+r()*.28),0,7);g.fill()}
 if(hy>0&&p.atmo<10){g.fillStyle='rgba(240,248,255,.85)';g.beginPath();g.ellipse(cx,cy-R,R*.7,R*.22,0,0,7);g.fill();g.beginPath();g.ellipse(cx,cy+R,R*.6,R*.18,0,0,7);g.fill()}
 if(p.atmo>=6&&p.atmo<10){g.fillStyle='rgba(255,255,255,.35)';for(let k=0;k<10;k++){g.beginPath();g.ellipse(cx+(r()-.5)*R*2,cy+(r()-.5)*R*1.8,R*(.15+r()*.3),R*.05,r()-.5,0,7);g.fill()}}
 const sh=g.createRadialGradient(cx-R*.45,cy-R*.45,R*.1,cx-R*.2,cy-R*.2,R*1.65);sh.addColorStop(0,'rgba(0,0,0,0)');sh.addColorStop(.55,'rgba(0,0,0,.15)');sh.addColorStop(1,'rgba(0,0,0,.92)');g.fillStyle=sh;g.fillRect(0,0,W,W);
 if(p.pop>=6){g.fillStyle='rgba(255,214,120,.9)';for(let k=0;k<(p.pop-5)*9;k++){const a=Math.PI*(.05+r()*.6),d=R*(.55+r()*.4);g.fillRect(cx+Math.cos(a)*d*.9,cy+Math.sin(a)*d*.9,1.4,1.4)}}
 g.restore();g.strokeStyle='rgba(255,255,255,.25)';g.lineWidth=1.2;g.beginPath();g.arc(cx,cy,R,Math.PI*.95,Math.PI*1.6);g.stroke()}

/* side panel */
const panel=$('panel'),pbody=$('pbody');
const missionsAt=i=>visMissions().filter(m=>m.hex===i);
function missionList(arr){return `<div class="mlist">${arr.map(m=>`<button data-mis="${esc(m.id)}"><i style="background:${PIN[m.status]}"></i><span>${esc(m.title)}</span><small>${STATUS_LABEL[m.status]}${m.hex==null?' · not on map':''}</small></button>`).join('')}</div>`}
const hereBlock=i=>{const a=missionsAt(i);return a.length?'<h4>Missions here</h4>'+missionList(a):''};
function costLines(legs){const T=DB.travel,c=journeyCost(legs,T.eff,T.crew,T.sleepers.length);
 return `<dl class="kv" style="margin-top:8px"><dt>Time</dt><dd>${c.tw} weeks at Effect ${T.eff>=0?'+':''}${T.eff}${typeof stopDaysOn==='function'&&stopDaysOn()?`, plus 1D days in-system at each of ${legs.length} stop${legs.length>1?'s':''}`:''}</dd><dt>Fuel</dt><dd>${fmt(c.jf)} t jump${legs.length>1?` (includes ${fmt(jumpBase())} t × ${legs.length} jumps to start each)`:` (includes ${fmt(jumpBase())} t to start it)`} + ${fmt(c.cf)} t cryopods = <b>${fmt(c.jf+c.cf)} t</b></dd><dt>Food</dt><dd>${fmt(c.food)} t for ${c.awake} awake</dd>${legs.length>1?`<dt>Largest jump</dt><dd>${fmt(c.big)} t of fuel</dd>`:''}</dl><p class="small muted">Crew, cryopods and Effect come from the Travel page.</p>`}
function routeBox(i){if(i===DB.ship)return '<div class="box"><p>Your ship is here.</p></div>';
 if(route&&route.to.i===i){if(route.fail)return `<div class="box warnbox"><p>No route with jumps of ${maxHop()} parsecs or less through charted systems. Raise the difficulty limit or reveal more systems.</p></div>`;
  const legs=route.path.slice(1).map((y,k)=>({y,d:hexDist(route.path[k].i,y.i)}));
  return `<div class="box"><strong>${route.jumps} jump${route.jumps>1?'s':''} · ${route.pc} parsecs</strong><ol class="legs">${legs.map(l=>`<li>${esc(placeName(l.y.i))} · ${l.d} pc · ${dLabel(l.d)}</li>`).join('')}</ol>${costLines(legs.map(l=>l.d))}<div class="acts"><button data-pact="plan" data-hex="${route.path[1].i}">Plan first jump in Travel</button></div></div>`}
 const d=hexDist(i,DB.ship);
 const one=d<=maxHop()?`<p>One jump at Jump-${J()}: ${dLabel(d)}.</p>${costLines([d])}<div class="acts"><button data-pact="plan" data-hex="${i}">Plan this jump in Travel</button></div>`:d<=maxReach()?`<p>One jump would be ${dLabel(d)}, above your ${CAP}+ limit. Plot a route to split it.</p>`:`<p>Too far for one jump; the limit at Jump-${J()} is ${maxReach()} parsecs. Plot a route to split it.</p>`;
 return `<div class="box"><strong>${d} parsec${d===1?'':'s'} from your ship</strong>${one}</div>`}
const routeActs=i=>`${i!==DB.ship?'<button data-pact="route">Plot route</button>':''}${route?'<button class="alt" data-pact="clear">Clear route</button>':''}`;
function openPanel(){panel.hidden=false;req()}
function showSys(y){sel={type:'sys',y};const p=parts(y.uwp),z=zoneOf(y),R=T(y.i),codes=tradeCodes(p);
 pbody.innerHTML=`<div class="phead"><canvas id="planet" width="184" height="184" aria-hidden="true"></canvas><div><h2>${esc(y.name)}</h2>${typeof starNameOf==='function'&&(starNameOf(y)!==y.name||mainNameOf(y)!==y.name)?`<p class="sub">${starNameOf(y)!==y.name?`Star ${esc(starNameOf(y))}`:''}${starNameOf(y)!==y.name&&mainNameOf(y)!==y.name?' · ':''}${mainNameOf(y)!==y.name?`Main world ${esc(mainNameOf(y))}`:''}</p>`:''}<p class="sub">Hex ${hexCode(y.i)} · ${esc(R.name)}</p><p class="sub">${esc(R.desc||'')}</p><div class="pills"><span class="pill ${z}">${z} zone</span><span class="pill ${esc(wRel(y))}">${esc(wRel(y))}</span>${y.cap?'<span class="pill">Core capital</span>':''}${gm()&&!y.rev?'<span class="pill st-hidden">Hidden from players</span>':''}${wTags(y).map(wTagPill).join('')}</div></div></div>
 <div class="uwp">${esc(y.uwp)}</div>
 <dl class="kv"><dt>Starport</dt><dd>${p.port} · ${PORT[p.port]}</dd><dt>Size</dt><dd>${p.size?(p.size*1600).toLocaleString()+' km':'Asteroid belt'}</dd><dt>Atmosphere</dt><dd>${ATMO[p.atmo]}</dd><dt>Hydrographics</dt><dd>${Math.min(p.hydro,10)*10}% water</dd><dt>Population</dt><dd>${p.pop?'About 10<sup>'+p.pop+'</sup>':'Uninhabited'}</dd><dt>Government</dt><dd>${GOV[p.gov]}</dd><dt>Law level</dt><dd>${p.law}</dd><dt>Tech level</dt><dd>${p.tech}</dd><dt>Trade codes</dt><dd>${codes.join(' ')||'None'}</dd><dt>Star</dt><dd>${STAR_NAME[y.star]}</dd><dt>Gas giant</dt><dd>${y.gas?'Yes, '+esc(y.scoop||'normal')+' scooping':'None'}</dd><dt>Controlled by</dt><dd>${esc(wCtl(y))}</dd><dt>Market</dt><dd>${esc(wMkt(y))} · ${esc(worldTradeAccess(y))} trade</dd><dt>Strategic</dt><dd>${esc(wStr(y))}</dd>${y.visits&&y.visits.length?`<dt>Visits</dt><dd>${y.visits.length}, last ${esc(y.visits[y.visits.length-1].date)}</dd>`:''}</dl>
 ${y.note?`<p class="small" style="margin-top:10px">${esc(y.note)}</p>`:''}${gm()&&y.gm?`<p class="small warn">GM notes: ${esc(y.gm)}</p>`:''}
 ${routeBox(y.i)}${hereBlock(y.i)}
 <div class="acts">${routeActs(y.i)}<button class="alt" data-pact="link">Copy link</button><button class="alt${gmc('systemsAdd')}" data-pact="edit">Edit world</button><button class="alt${gmc('missionsEdit')}" data-pact="pinhere">Pin a mission here</button><button class="alt${can('moveShip')?'':' gm'}" data-pact="ship">Move ship here</button><button class="alt gm" data-pact="rev">${y.rev?'Hide from players':'Reveal to players'}</button></div>
 ${gm()&&editMode?'<p class="note">Edit mode: drag this world on the map to move it.</p>':''}`;
 drawPlanet($('planet'),p,y.i);openPanel()}
function showHex(i){sel={type:'hex',i};pbody.innerHTML=`<h2>Empty hex</h2><p class="sub">Hex ${hexCode(i)} · ${esc(T(i).name)}</p><p class="sub">${esc(T(i).desc||'')}</p>${routeBox(i)}${hereBlock(i)}<div class="acts">${routeActs(i)}<button class="${gmc('systemsAdd').trim()}" data-pact="addrand">Add random world here</button><button class="alt${gmc('systemsAdd')}" data-pact="addsys">Add a world here</button><button class="alt${gmc('missionsEdit')}" data-pact="pinhere">Pin a mission here</button><button class="alt${can('moveShip')?'':' gm'}" data-pact="ship">Move ship here</button></div>`;openPanel()}
function showMission(m){sel={type:'mis',m};const h=m.hex;
 pbody.innerHTML=`<h2>${esc(m.title)}</h2><div class="pills"><span class="pill st-${m.status}">${STATUS_LABEL[m.status]}</span><span class="pill ${m.priority}">${m.priority} priority</span>${m.deadline?`<span class="pill">Due ${esc(m.deadline)}</span>`:''}</div>
 <p style="margin-top:12px;white-space:pre-wrap">${esc(m.briefing||'No briefing.')}</p><p class="sub">${h==null?'Not placed on the map.':esc(placeName(h))+' · Hex '+hexCode(h)+' · '+esc(T(h).name)}</p>${h!=null?routeBox(h):''}
 <div class="acts">${h!=null?'<button data-pact="goto">Show on map</button>'+routeActs(h):''}<button class="alt" data-pact="board">Open on Mission Board</button><button class="alt${gmc('mapPins')}" data-pact="mmove">${h==null?'Place on map':'Move pin'}</button>${h!=null?`<button class="alt${gmc('mapPins')}" data-pact="munpin">Remove pin</button>`:''}</div>`;openPanel()}
function showMissionList(){sel={type:'list'};const rank={active:0,available:1,hidden:2,completed:3,failed:4},list=visMissions().slice().sort((a,b)=>rank[a.status]-rank[b.status]);
 pbody.innerHTML=`<h2>Missions</h2><p class="sub">${gm()?'Every mission, including hidden ones.':'Active and available missions.'}</p>${list.length?missionList(list):'<p>No missions posted yet.</p>'}<div class="acts"><button class="alt" data-pact="boardall">Open Mission Board</button></div>`;openPanel()}
function showUnplaced(){sel={type:'unplaced'};pbody.innerHTML=`<h2>Worlds to place</h2><p class="sub">Imported worlds. Tap one, then tap an empty hex on the map, or let the hub choose.</p>${DB.unplaced.length?`<div class="acts" style="margin-bottom:10px"><button data-pact="autoplace">Place them all for me</button></div><div class="mlist">${DB.unplaced.map((w,k)=>`<button data-unp="${k}"><i style="background:${STAR_COL[w.star]||'#fff'}"></i><span>${esc(w.name)}</span><small>${esc(w.uwp)}</small></button>`).join('')}</div>`:'<p>Nothing waiting.</p>'}`;openPanel()}
function refreshPanel(){if(panel.hidden||!sel)return;const t=sel.type;
 if(t==='sys'){if(!DB.systems.includes(sel.y)){const y2=SBH.get(sel.y.i);if(y2&&y2.name===sel.y.name)sel.y=y2}if(!DB.systems.includes(sel.y)||(!gm()&&!sel.y.rev)){closePanel();return}showSys(sel.y)}
 else if(t==='hex')showHex(sel.i);
 else if(t==='mis'){if(!visMissions().includes(sel.m)){closePanel();return}showMission(sel.m)}
 else if(t==='list')showMissionList();else if(t==='unplaced'){if(gm())showUnplaced();else closePanel()}
 else if(typeof fleetRefresh==='function')fleetRefresh(t)}
function closePanel(){panel.hidden=true;sel=null;req()}
$('close').onclick=closePanel;
function setPlacing(m){placing=m;if(m){closePanel();toast('Tap a world or hex to place “'+m.title+'”.',true,()=>{placing=null;showMission(m)})}else hideToast()}
function setPlacingWorld(w){placingWorld=w;if(w){closePanel();toast('Tap an empty hex to place '+w.name+'.',true,()=>{placingWorld=null;showUnplaced()})}else hideToast()}
function chartChanged(text,secret){indexSystems();commit(text,secret);updUnplaced();refreshNames();req()}
function moveSys(y,t){if(t<0||t===y.i){showSys(y);return}if(SBH.has(t)){toast('That hex already has a world.');return}
 /* generated star and world names come from the hex, so keep the current ones before moving */
 if(typeof starNameOf==='function'){const sn=starNameOf(y),wn=mainNameOf(y);if(!(y.starName||'').trim()&&sn!==y.name)y.starName=sn;if(!(y.worldName||'').trim()&&wn!==y.name&&!/ \d+$/.test(wn))y.worldName=wn}
 const old=y.i;y.i=t;DB.missions.forEach(m=>{if(m.hex===old)m.hex=t});
 /* everything else that points at the old hex follows the world: intel, contacts, System View surveys and lore links */
 for(const x of (DB.intel||[]).concat(DB.contacts||[]))if(x.hex!==''&&x.hex!=null&&+x.hex===old)x.hex=t;
 if(DB.survey&&DB.survey.hex&&DB.survey.hex[old]&&!DB.survey.hex[t]){DB.survey.hex[t]=DB.survey.hex[old];delete DB.survey.hex[old]}
 {const oc=hexCode(old),nc=hexCode(t),re=new RegExp('\\[\\['+oc+'(\\||\\]\\])','g'),fix=s=>typeof s==='string'?s.replace(re,'[['+nc+'$1'):s;
  for(const x of (Array.isArray(DB.lorePages)?DB.lorePages:[])){(x.secs||[]).forEach(z=>z.t=fix(z.t));if(x.gm){(x.gm.secs||[]).forEach(z=>z.t=fix(z.t));x.gm.notes=fix(x.gm.notes)}}}if(DB.ship===old){DB.ship=t;rangeKey=''}route=null;chartChanged(`Moved ${y.name} from hex ${hexCode(old)} to ${hexCode(t)}`);rebuildRange();showSys(y)}
const curTarget=()=>sel.type==='sys'?sel.y:sel.type==='hex'?(SBH.get(sel.i)||{i:sel.i,name:'Hex '+hexCode(sel.i)}):sel.type==='mis'&&sel.m.hex!=null?(SBH.get(sel.m.hex)||{i:sel.m.hex,name:'Hex '+hexCode(sel.m.hex)}):null;
const PACT={
 link(){const i=sel&&(sel.y?sel.y.i:sel.i);if(i==null)return;const u=hexLink(i);(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>toast('Link to hex '+hexCode(i)+' copied.'),()=>dialog('Link to this system',`<p>Copy this link:</p><input class="copyurl" readonly value="${esc(u)}" onfocus="this.select()">`,[{label:'Close',value:null}]))},
 route(){const t=curTarget();if(t){route=plotRoute(t);refreshPanel()}},
 clear(){route=null;refreshPanel()},
 plan(b){DB.travel.dest=+b.dataset.hex;persist();go('travel')},
 autoplace(){if(!gmOK())return;const done=autoPlace(DB);if(!done.length)return toast('No suitable empty hexes were found.');chartChanged('Placed '+done.join(', '));toast('Placed '+done.length+' world'+(done.length>1?'s':'')+'.');if(DB.unplaced.length)showUnplaced();else closePanel()},
 ship(){if(!can('moveShip'))return;const i=sel.type==='sys'?sel.y.i:sel.i;DB.ship=i;route=null;rangeKey='';rebuildRange();chartChanged('Moved the ship to '+placeName(i));refreshPanel()},
 rev(){if(!gmOK())return;sel.y.rev=!sel.y.rev;chartChanged((sel.y.rev?'Revealed ':'Hid ')+sel.y.name+(sel.y.rev?' to players':' from players'),true);showSys(sel.y)},
 edit(){if(gm()){SYSEDIT={id:sel.y.i};go('systems')}},
 addsys(){if(!can('systemsAdd')||SBH.has(sel.i))return;SYSEDIT={newHex:sel.i};go('systems')},
 addrand(){if(!can('systemsAdd')||SBH.has(sel.i))return;const y=randomWorld(sel.i);DB.systems.push(y);rangeKey='';rebuildRange();chartChanged(`Charted ${y.name} at hex ${hexCode(y.i)} (${y.uwp[4]==='0'?'uninhabited':'inhabited'})`);showSys(y)},
 pinhere(){if(can('missionsEdit')){MISEDIT={newHex:sel.type==='sys'?sel.y.i:sel.i};go('missions')}},
 goto(){const h=sel.m.hex;if(h!=null)flyTo(CX[h],CY[h],Math.max(V.s,1.6))},
 board(){MISFOCUS=sel.m.id;go('missions')},boardall(){go('missions')},
 mmove(){if(can('mapPins'))setPlacing(sel.m)},
 munpin(){if(!can('mapPins'))return;sel.m.hex=null;chartChanged('Removed the map pin for '+sel.m.title);showMission(sel.m)}};
pbody.addEventListener('click',e=>{const ub=e.target.closest('[data-unp]');if(ub){const w=DB.unplaced[+ub.dataset.unp];if(w&&gmOK())setPlacingWorld(w);return}
 const mb=e.target.closest('[data-mis]');if(mb){const m=DB.missions.find(x=>x.id===mb.dataset.mis);if(m){showMission(m);if(m.hex!=null)flyTo(CX[m.hex],CY[m.hex],Math.max(V.s,1.6))}return}
 const b=e.target.closest('[data-pact]');if(!b||!sel||b.disabled)return;const f=PACT[b.dataset.pact];if(f)f(b)});

/* pointer input */
const ptrs=new Map();let gest=null;
const pos=e=>{const r=cv.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
const hideHint=()=>{$('hint').style.opacity=0};
function sysNear(p,rad){let best=null,bd=rad*rad;for(const y of visSystems()){const d=(CX[y.i]*V.s+V.tx-p.x)**2+(CY[y.i]*V.s+V.ty-p.y)**2;if(d<bd){bd=d;best=y}}return best}
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);const p=pos(e);ptrs.set(e.pointerId,p);hideHint();fly=null;
 if(ptrs.size===1){const mid=e.button===1,hit=!mid&&editMode&&gmOK()&&!placing&&!placingWorld?sysNear(p,20):null;gest=hit?{type:'move',sys:hit,x:p.x,y:p.y,moved:false,ghost:-1}:{type:painting&&!mid?'paint':'pan',btn:e.button,x:p.x,y:p.y,tx:V.tx,ty:V.ty,moved:false};if(painting&&!hit&&!mid){stroke=stroke||new Map();paintAt(p)}}
 else if(ptrs.size===2){if(gest&&gest.type==='paint')stroke=null;const [a,b]=[...ptrs.values()];gest={type:'pinch',d:Math.hypot(a.x-b.x,a.y-b.y)||1,mx:(a.x+b.x)/2,my:(a.y+b.y)/2,s:V.s,tx:V.tx,ty:V.ty}}});
cv.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId)||!gest)return;const p=pos(e);ptrs.set(e.pointerId,p);
 if(gest.type==='pan'){const dx=p.x-gest.x,dy=p.y-gest.y;if(Math.hypot(dx,dy)>5)gest.moved=true;if(gest.moved){V.tx=gest.tx+dx;V.ty=gest.ty+dy;clampView();staticDirty=true;req()}}
 else if(gest.type==='paint')paintAt(p);
 else if(gest.type==='move'){if(Math.hypot(p.x-gest.x,p.y-gest.y)>6)gest.moved=true;if(gest.moved){gest.ghost=hexAt((p.x-V.tx)/V.s,(p.y-V.ty)/V.s);gest.px=p.x;gest.py=p.y;req()}}
 else if(gest.type==='pinch'&&ptrs.size>=2){const [a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2,s=clamp(gest.s*d/gest.d,minS(),maxS),wx=(gest.mx-gest.tx)/gest.s,wy=(gest.my-gest.ty)/gest.s;V.s=s;V.tx=mx-wx*s;V.ty=my-wy*s;clampView();staticDirty=true;req()}});
function endPtr(e){if(!ptrs.has(e.pointerId))return;const p=pos(e);ptrs.delete(e.pointerId);
 if(gest&&gest.type==='pan'&&!gest.moved&&ptrs.size===0&&gest.btn!==1)tap(p);
 if(gest&&gest.type==='paint'&&ptrs.size===0)commitPaint();
 if(gest&&gest.type==='move'&&ptrs.size===0){const g0=gest;gest=null;if(g0.moved)moveSys(g0.sys,g0.ghost);else showSys(g0.sys)}
 if(ptrs.size===1){const q=[...ptrs.values()][0];gest={type:'pan',x:q.x,y:q.y,tx:V.tx,ty:V.ty,moved:true}}else if(!ptrs.size)gest=null}
cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);
cv.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e);fly=null;zoomAt(p.x,p.y,Math.exp(-e.deltaY*(e.ctrlKey?.01:.0016)));hideHint()},{passive:false});
function tap(p){const wx=(p.x-V.tx)/V.s,wy=(p.y-V.ty)/V.s;if(!placing&&!placingWorld&&typeof fleetTap==='function'&&fleetTap(p,wx,wy))return;if(!inArea(hexAt(wx,wy))){if(!placing&&!placingWorld)closePanel();return}
 if(placingWorld){const i=hexAt(wx,wy);if(i<0)return;if(SBH.has(i)){toast('That hex already has a world. Tap an empty hex.',true,()=>{placingWorld=null;showUnplaced()});return}
  const w=placingWorld;const y={i,name:w.name,uwp:w.uwp,star:w.star,gas:w.gas,scoop:w.gas?(w.scoop||'normal'):'',cap:false,kc:false,lore:true,note:w.note||'',gm:w.gm||'',rev:w.rev,zone:'',base:'Green',folder:w.folder||'',relation:w.relation||'',control:w.control||'',primary:w.primary||'',residents:w.residents||[],disp:w.disp||0,market:w.market||'',strategic:w.strategic||'',visits:w.visits||[]};
  DB.systems.push(y);DB.unplaced=DB.unplaced.filter(u=>u!==w);placingWorld=null;hideToast();chartChanged('Placed '+y.name+' at hex '+hexCode(i));showSys(y);return}
 if(placing){const i=hexAt(wx,wy);if(i>=0){const m=placing;m.hex=i;placing=null;hideToast();chartChanged('Pinned '+m.title+' at '+placeName(i));showMission(m)}return}
 if(L.missions)for(const h of pinHits)if((h.x-p.x)**2+(h.y-p.y)**2<15*15){showMission(h.m);return}
 const cn=typeof contactNear==='function'&&contactNear(p);if(cn!=null){showContactsAt(cn);return}
 const best=sysNear(p,18);if(best)showSys(best);else{const i=hexAt(wx,wy);if(i>=0)showHex(i);else closePanel()}}
$('zin').onclick=()=>zoomAt(vw/2,vh/2,1.45);$('zout').onclick=()=>zoomAt(vw/2,vh/2,1/1.45);
$('zfit').onclick=()=>{fit();clampView();req()};
$('zship').onclick=()=>{const y=shipSys();if(y)showSys(y);else showHex(DB.ship);flyTo(CX[DB.ship],CY[DB.ship],Math.max(V.s,1.6))};
addEventListener('keydown',e=>{if(current!=='chart'||!$('dlg').hidden||e.target.closest('input,select,textarea'))return;if(e.key==='+'||e.key==='=')zoomAt(vw/2,vh/2,1.3);else if(e.key==='-')zoomAt(vw/2,vh/2,1/1.3);else if(e.key==='Escape'){if(placingWorld)setPlacingWorld(null);else if(placing)setPlacing(null);else closePanel()}else{const m={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key];if(m){V.tx+=m[0];V.ty+=m[1];clampView();staticDirty=true;req()}}});

/* toolbar */
document.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>{const k=b.dataset.layer;L[k]=!L[k];b.setAttribute('aria-pressed',L[k]);if(k==='grid')buildWorldImage();staticDirty=true;req()});
$('cap').onchange=()=>{CAP=+$('cap').value;rebuildRange();if(route)route=plotRoute(route.to);refreshPanel()};
/* map search: system, star or main-world name, hex code, or words in a world's notes */
function refreshNames(){if($('qRes')&&!$('qRes').hidden)qSearch()}
let qHits=[],qSel=0;
function qMatches(v){v=v.trim().toLowerCase();if(!v)return [];const G=gm(),hx=v.replace(/^hex\s*/,'');
 const out=[];
 if(/^\d{4}$/.test(hx)){const c=+hx.slice(0,2)-1,r=+hx.slice(2)-1;if(c>=0&&c<COLS&&r>=0&&c+r*COLS<N){const i=c+r*COLS,y=SBH.get(i);out.push({i,y:y&&(G||y.rev)?y:null,score:0,why:''})}}
 for(const y of visSystems()){const names=[[y.name,'']];
  if(typeof starNameOf==='function'){const st=starNameOf(y),mw=mainNameOf(y);if(st!==y.name)names.push([st,'star']);if(mw!==y.name)names.push([mw,'main world'])}
  let best=null;for(const [n,k] of names){const l=n.toLowerCase(),sc=l===v?1:l.startsWith(v)?2:l.split(/[\s'\-]+/).some(w=>w.startsWith(v))?3:l.includes(v)?4:9;if(sc<9&&(!best||sc<best.score))best={score:sc,why:k?`${k}: ${n}`:''}}
  if(!best&&v.length>=3){const t=[y.note,G?y.gm:'',(y.residents||[]).join(' ')].join(' ').toLowerCase();if(t.includes(v))best={score:6,why:'in notes'}}
  if(best)out.push({i:y.i,y,...best})}
 return out.sort((a,b)=>a.score-b.score||(b.y&&b.y.cap)-(a.y&&a.y.cap)||String(a.y&&a.y.name).localeCompare(String(b.y&&b.y.name))).slice(0,8)}
function qSearch(){const box=$('qRes'),rc=$('q').getBoundingClientRect();box.style.top=Math.round(rc.bottom+4)+'px';box.style.left=Math.round(rc.left)+'px';qHits=qMatches($('q').value);qSel=0;if(!qHits.length){box.innerHTML=$('q').value.trim()?'<div class="qnone">No charted system matches.</div>':'';box.hidden=!$('q').value.trim();return}
 box.innerHTML=qHits.map((h,k)=>{const y=h.y,t=T(h.i);return `<button type="button" class="qhit${k===qSel?' on':''}" data-k="${k}"><b>${esc(y?y.name:'Empty hex')}</b><span>${esc([h.why,'Hex '+hexCode(h.i),t.name].filter(Boolean).join(' · '))}</span></button>`}).join('');box.hidden=false}
function qPick(k){const h=qHits[k];if(!h)return;$('qRes').hidden=true;$('q').value='';$('q').blur();if(h.y)showSys(h.y);else showHex(h.i);flyTo(CX[h.i],CY[h.i],Math.max(V.s,1.8))}
function findSys(){if(!qHits.length)qSearch();if(qHits.length)qPick(qSel);else if($('q').value.trim())toast('No charted system matches that.')}
$('q').addEventListener('input',qSearch);$('q').addEventListener('focus',()=>{if($('q').value.trim())qSearch()});
$('q').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();findSys()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!qHits.length)return;e.preventDefault();qSel=(qSel+(e.key==='ArrowDown'?1:qHits.length-1))%qHits.length;document.querySelectorAll('#qRes .qhit').forEach((b,k)=>b.classList.toggle('on',k===qSel))}else if(e.key==='Escape'){$('qRes').hidden=true;$('q').blur()}});
$('q').addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#qRes'))return;$('qRes').hidden=true},150));
$('qRes').addEventListener('mousedown',e=>e.preventDefault());$('qRes').addEventListener('click',e=>{const b=e.target.closest('.qhit');if(b)qPick(+b.dataset.k)});
$('misBtn').onclick=showMissionList;
function setEdit(on){editMode=on;$('editBtn').setAttribute('aria-pressed',on);if(on){if(painting)setPaint(false);toast('Drag a world to move it. Tap a world or empty hex to edit or add.')}}
$('editBtn').onclick=()=>setEdit(!editMode);
function updUnplaced(){$('unpBtn').textContent='Worlds to place ('+DB.unplaced.length+')';$('unpBtn').hidden=!DB.unplaced.length}
$('unpBtn').onclick=showUnplaced;
let tSel=new Set(),tTool='select';
function fillTypeSelect(){const cur=$('paintReg').value;$('paintReg').innerHTML=DB.terr.map((t,k)=>`<option value="${k}">${esc(k===0?'Unclaimed (erase)':t.name)}</option>`).join('');$('paintReg').value=cur&&DB.terr[+cur]?cur:String(Math.min(1,DB.terr.length-1))}
function updTerrBar(){$('tApply').textContent=`Apply to ${tSel.size} hex${tSel.size===1?'':'es'}`;$('tApply').disabled=!tSel.size;$('tClear').disabled=!tSel.size;$('tApply').hidden=$('tClear').hidden=tTool!=='select'}
function setPaint(on){if(on&&editMode)setEdit(false);painting=on;$('paintBtn').setAttribute('aria-pressed',on);$('paintBar').hidden=!on;cv.classList.toggle('painting',on);if(on){closePanel();fillTypeSelect();updTerrBar();toast(tTool==='select'?'Tap or drag to select hexes, then choose a territory and Apply. Drag from a selected hex to deselect.':'Drag to paint the chosen territory.')}else{tSel.clear();stroke=null}req()}
$('tTool').onchange=()=>{tTool=$('tTool').value;tSel.clear();updTerrBar();req()};
$('tClear').onclick=()=>{tSel.clear();updTerrBar();req()};
$('tManage').onclick=()=>{setPaint(false);openSec.add('terr');go('gm-settings');setTimeout(()=>{const e=$('terrTypes');if(e)e.scrollIntoView({block:'start'})},50)};
$('tApply').onclick=()=>{if(!gmOK()||!tSel.size)return;const v=+$('paintReg').value,t=DB.terr[v];undoStack.push(reg.slice());if(undoStack.length>25)undoStack.shift();const n=tSel.size;for(const i of tSel)reg[i]=v;tSel.clear();updTerrBar();rebuildTerritory();commit(`Set ${n} hex${n>1?'es':''} to ${v?t.name:'unclaimed space'}`)};
$('paintBtn').onclick=()=>setPaint(!painting);$('paintDone').onclick=()=>setPaint(false);
function paintAt(p){const i=hexAt((p.x-V.tx)/V.s,(p.y-V.ty)/V.s);if(!inArea(i))return;if(tTool==='select'){if(gest&&gest.add===undefined)gest.add=!tSel.has(i);for(const j of within(i,+$('brush').value).keys())gest.add?tSel.add(j):tSel.delete(j);updTerrBar();req();return}const v=+$('paintReg').value;for(const j of within(i,+$('brush').value).keys())stroke.set(j,v);req()}
function commitPaint(){if(tTool==='select'){if(gest)gest.add=undefined;stroke=null;return}if(!stroke||!stroke.size||!gmOK()){stroke=null;return}undoStack.push(reg.slice());if(undoStack.length>25)undoStack.shift();const n=stroke.size,v=+$('paintReg').value;for(const [i,x] of stroke)reg[i]=x;stroke=null;rebuildTerritory();commit(`Painted ${n} hexes as ${v?DB.terr[v].name:'unclaimed space'}`)}
$('undo').onclick=()=>{const prev=undoStack.pop();if(prev){reg=prev;rebuildTerritory();commit('Undid a territory change')}};

/* page hook */
function chartShow(){indexSystems();computeArea();if(!chartReady){chartReady=true;rebuildTerritory()}resize();rangeKey='';rebuildRange();updUnplaced();refreshNames();if(!gm()){if(editMode)setEdit(false);if(painting)setPaint(false)}if(route&&!route.fail)route=plotRoute(route.to);refreshPanel();staticDirty=true;req()}
function chartFocus(i){requestAnimationFrame(()=>{const y=SBH.get(i);if(y&&(gm()||y.rev))showSys(y);else showHex(i);flyTo(CX[i],CY[i],Math.max(V.s,1.6))})}
let SYSEDIT=null,MISEDIT=null,MISFOCUS=null;
page('chart','Star Chart',chartShow);

/* ---------- export the chart as an image for Roll20 ----------
 Roll20's Hex (H) grid (flat-topped hexes in columns, like this chart) is not 70 px and not a perfect hexagon.
 Community measurements of its default cell: columns 69.585 px apart, rows 79.689 px apart. The export stretches
 the chart a fraction of a percent so its hexes land on exactly that spacing. */
const R20_COL=69.585127490377,R20_ROW=79.688789983504;
function exportBounds(area){let c0=COLS,c1=0,r0=ROWS,r1=0;const take=i=>{const c=i%COLS,r=(i/COLS)|0;c0=Math.min(c0,c);c1=Math.max(c1,c);r0=Math.min(r0,r);r1=Math.max(r1,r)};
 if(area==='view'){c0=clamp(Math.floor((-V.tx/V.s-S)/(1.5*S)),0,COLS-1);c1=clamp(Math.ceil(((vw-V.tx)/V.s-S)/(1.5*S)),0,COLS-1);r0=clamp(Math.floor((-V.ty/V.s)/H3)-1,0,ROWS-1);r1=clamp(Math.ceil(((vh-V.ty)/V.s)/H3),0,ROWS-1)}
 else{for(let i=0;i<N;i++)if(reg[i])take(i);take(DB.ship);for(const m of DB.missions)if(m.hex!=null)take(m.hex);c0=Math.max(0,c0-3);c1=Math.min(COLS-1,c1+3);r0=Math.max(0,r0-3);r1=Math.min(ROWS-1,r1+3)}
 c0-=c0%2;return {c0,c1,r0,r1}}
/* Hex spacing in the image. 'regular': true hexagons, 70 px between neighbouring hex centres, so
   Roll20's ruler (70 px = 1 unit) measures parsecs exactly and nothing can drift. 'grid': the
   older measured Roll20 Hex (H) spacing, with the GM's correction factors for any drift left. */
const REG_COL=70*1.5*S/H3,REG_ROW=70;
function exportSpacing(o){const fx=+o.fx||1,fy=+o.fy||1;return o.mode==='grid'?[R20_COL*fx,R20_ROW*fy]:[REG_COL*fx,REG_ROW*fy]}
function exportSize(o){const k=o.scale,[c0,r0]=exportSpacing(o),cs=c0*k,rs=r0*k,b=exportBounds(o.area);return {...b,k,cs,rs,w:Math.ceil((b.c1-b.c0)*cs+2*cs/1.5),h:Math.ceil((b.r1-b.r0+1)*rs+rs/2)}}
function renderExport(o){const z=exportSize(o),k=z.k,sxs=z.cs/(1.5*S),sys=z.rs/H3,ox=-z.c0*1.5*S*sxs+(+o.nx||0)*k,oy=-z.r0*H3*sys+(+o.ny||0)*k,G=o.gm;
 const c=document.createElement('canvas');c.width=z.w;c.height=z.h;const g=c.getContext('2d');if(!g)throw new Error('canvas');
 g.fillStyle='#05070c';g.fillRect(0,0,z.w,z.h);
 g.setTransform(sxs,0,0,sys,ox,oy);
 for(const [x,y,r,col,a] of nebula){const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${col},${a})`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)}
 for(const s of bgStars){g.fillStyle=`rgba(${s.c},${s.a})`;g.fillRect(s.x,s.y,s.r*.8,s.r*.8)}
 DB.terr.forEach((t,i)=>{if(t.fill&&i){g.fillStyle=t.fill;g.fill(regionPaths[i])}});
 DB.terr.forEach((t,k)=>{if(!k||!t.occupied||!regionPaths[k])return;g.save();g.clip(regionPaths[k]);g.strokeStyle='rgba(228,35,45,.5)';g.lineWidth=2.2;g.beginPath();for(let x=-WORLD;x<WORLD;x+=14){g.moveTo(x,0);g.lineTo(x+WORLD,WORLD)}g.stroke();g.restore()});
 if(o.front){g.fillStyle='rgba(255,48,60,.13)';g.fill(frontPath)}
 if(o.grid){g.lineWidth=1.1/sxs;g.strokeStyle='rgba(150,190,210,.28)';g.stroke(gridPath)}
 g.lineJoin=g.lineCap='round';
 for(const [lw,a] of [[30,.045],[19,.07],[11,.11],[6,.2]]){g.lineWidth=lw;g.strokeStyle=`rgba(205,218,228,${a})`;g.stroke(outerPath)}
 g.lineWidth=2.4;g.strokeStyle='rgba(218,230,238,.92)';g.stroke(outerPath);
 g.setLineDash([2.2,5]);g.lineWidth=1.9;g.strokeStyle='rgba(238,242,246,.8)';g.stroke(innerPath);g.setLineDash([]);
 g.setTransform(1,0,0,1,0,0);
 const P=i=>[CX[i]*sxs+ox,CY[i]*sys+oy],u=Math.pow(k,.6);
 g.textAlign='center';g.textBaseline='middle';
 for(const R of terrLabels()){const {x,y,t,size,rot}=R,px=x*sxs+ox,py=y*sys+oy,fs=size*sxs,lines=String(t).split('\n');if(px<-400||py<-200||px>z.w+400||py>z.h+200)continue;
  g.save();g.translate(px,py);g.rotate(rot||0);g.font=`${R.red?700:500} ${fs}px Cinzel,Georgia,serif`;
  lines.forEach((ln,j)=>{const yy=(j-(lines.length-1)/2)*fs*1.12;g.shadowColor=R.red?'rgba(255,30,40,.9)':'rgba(0,0,0,.95)';g.shadowBlur=(R.red?16:7)*sxs;g.fillStyle=R.red?'#e4232d':'#eaeff3';g.fillText(ln,0,yy)});g.restore()}
 g.textAlign='left';g.lineJoin='round';const showNames=o.names&&k>=.5;g.font=`600 ${Math.round(15*u)}px 'Barlow Condensed',sans-serif`;
 for(const y of DB.systems){if(!G&&!y.rev)continue;const [px,py]=P(y.i);if(px<-20||py<-20||px>z.w+20||py>z.h+20)continue;const r=(y.cap?6:3.6)*u,zn=zoneOf(y),col=STAR_COL[y.star]||'#fff';
  g.globalAlpha=.22;g.fillStyle=col;g.beginPath();g.arc(px,py,r*2.6,0,7);g.fill();g.globalAlpha=1;g.beginPath();g.arc(px,py,r,0,7);g.fill();let ring=r;
  if(zn!=='Green'){ring+=4*u;g.strokeStyle=zn==='Red'?'#ff4a55':'#f2b54a';g.lineWidth=2*u;g.beginPath();g.arc(px,py,ring,0,7);g.stroke()}
  if(y.cap){ring+=4*u;g.strokeStyle='rgba(240,245,250,.85)';g.lineWidth=1.4*u;g.beginPath();g.arc(px,py,ring,0,7);g.stroke()}
  wTags(y).slice(0,3).forEach((d,n)=>{const tx=px-ring-6*u-n*10*u,ty=py-ring-3*u,q=5*u;g.fillStyle=d.color||'#f2b54a';g.strokeStyle='rgba(2,5,9,.9)';g.lineWidth=1.4*u;g.beginPath();g.moveTo(tx,ty-q);g.lineTo(tx+q,ty);g.lineTo(tx,ty+q);g.lineTo(tx-q,ty);g.closePath();g.fill();g.stroke()});
  if(G&&!y.rev){g.strokeStyle='rgba(165,175,185,.75)';g.lineWidth=1.2*u;g.setLineDash([3*u,3*u]);g.beginPath();g.arc(px,py,ring+3*u,0,7);g.stroke();g.setLineDash([])}
  if(showNames){g.lineWidth=4*u;g.strokeStyle='rgba(2,5,9,.9)';g.strokeText(y.name,px+ring+6*u,py);g.fillStyle=y.cap?'#fff':'#c9d6df';g.fillText(y.name,px+ring+6*u,py)}}
 if(o.fleets!==false&&typeof drawFleets==='function')drawFleets(g,P,u,1,G,true);
 if(o.pins)for(const m of (G?DB.missions:DB.missions.filter(m=>m.status==='active'||m.status==='available'))){if(m.hex==null)continue;const [x,yy]=P(m.hex),c2=PIN[m.status],hy=yy-14*u-10*u;
  g.beginPath();g.moveTo(x,yy-10*u);g.arc(x,hy,8*u,Math.PI*.75,Math.PI*.25);g.closePath();g.fillStyle=c2;g.fill();g.lineWidth=1.6*u;g.strokeStyle='rgba(2,5,9,.95)';g.stroke();g.fillStyle='#0a1218';g.beginPath();g.arc(x,hy,2.6*u,0,7);g.fill();
  if(k>=.5){g.font=`600 ${Math.round(14*u)}px 'Barlow Condensed',sans-serif`;g.lineWidth=4*u;g.strokeStyle='rgba(2,5,9,.9)';g.strokeText(m.title,x+12*u,hy);g.fillStyle=c2;g.fillText(m.title,x+12*u,hy)}}
 if(o.ship){const [x,y]=P(DB.ship);g.fillStyle='#5fd6e6';g.beginPath();g.moveTo(x-8*u,y-22*u);g.lineTo(x+8*u,y-22*u);g.lineTo(x,y-10*u);g.closePath();g.fill()}
 return {canvas:c,z}}
let exportURL=null;
async function exportDialog(){const def={gm:false,scale:1,area:'all',fmt:'png',grid:true,names:true,pins:true,ship:true,front:true,mode:'regular',fx:1,fy:1,nx:0,ny:0,...(DB.exportOpts||{})};
 const opt=(n,v,l,cur)=>`<label class="check"><input type="radio" name="${n}" value="${v}" ${String(cur)===String(v)?'checked':''}> ${l}</label>`,chk=(id,l,v)=>`<label class="check"><input type="checkbox" id="${id}" ${v?'checked':''}> ${l}</label>`;
 const pct=v=>((v-1)*100).toFixed(2).replace(/\.?0+$/,'')+'%';
 const body=`<div class="form"><p class="muted small" style="margin:0">One hex equals one parsec.</p>
  <div><b>Hex spacing</b><br>${opt('xm','regular','Regular hexes, 70 px apart (recommended). Matches Roll20\'s current Hex (H) grid at cell height 1, and still lines up with Roll20\'s grid turned off.',def.mode)}${opt('xm','grid','Older Roll20 hex spacing (79.7 × 69.6 px), from community measurements',def.mode)}</div>
  <div><b>Version</b><br>${opt('xv','false','Player: revealed worlds only',def.gm)}${gm()?opt('xv','true','GM: every world, hidden ones marked',def.gm):''}</div>
  <div><b>Size</b><br>${opt('xs',1,'Full',def.scale)}${opt('xs',.5,'Half',def.scale)}${opt('xs',.25,'Quarter, no names',def.scale)}</div>
  <div><b>Area</b><br>${opt('xa','all','The whole map',def.area)}${opt('xa','view','What is on screen now',def.area)}</div>
  <div><b>File</b><br>${opt('xf','png','PNG, sharpest',def.fmt)}${opt('xf','jpg','JPEG, much smaller, Roll20\'s preferred type',def.fmt)}</div>
  <div>${chk('xg','Draw the hex grid into the image',def.grid)}${chk('xn','System names',def.names)}${chk('xp','Mission pins',def.pins)}${chk('xfm','Fleet markers',def.fleets!==false)}${chk('xh','Your ship',def.ship)}${chk('xfl','Front line',def.front)}</div>
  <details class="xcal"><summary><b>Drift correction</b> <span class="muted small" id="xCalNow">width ${pct(def.fx)}, height ${pct(def.fy)}</span></summary>
   <p class="muted small">Place the image at its exact size with its top-left corner on Roll20's grid. Then look at the far edges: how far past Roll20's grid does the map's last column and bottom row end? Use minus if it falls short, and halves are fine (0.5).</p>
   <div class="row"><label class="f">Right edge off by (hexes)<input id="xdx" type="number" step="0.25" value="0"></label><label class="f">Bottom edge off by (hexes)<input id="xdy" type="number" step="0.25" value="0"></label><button type="button" class="btn small alt" id="xReset">Clear correction</button></div></details>
  <details class="xcal"><summary><b>Nudge</b> <span class="muted small">${(+def.nx||0)||(+def.ny||0)?`right ${+def.nx||0} px, down ${+def.ny||0} px`:'none'}</span></summary>
   <p class="muted small">If the whole map sits a little off Roll20's grid, slide it here. Pixels at Full size; minus moves left or up. It is remembered for next time.</p>
   <div class="row"><label class="f">Right (px)<input id="xnx" type="number" step="1" value="${+def.nx||0}"></label><label class="f">Down (px)<input id="xny" type="number" step="1" value="${+def.ny||0}"></label></div></details>
  <p id="xInfo" class="small warn" style="margin:0"></p></div>`;
 let fx=+def.fx||1,fy=+def.fy||1;
 const read=()=>{const o={gm:gm()&&(document.querySelector('[name=xv]:checked')||{}).value==='true',scale:+document.querySelector('[name=xs]:checked').value,area:document.querySelector('[name=xa]:checked').value,fmt:document.querySelector('[name=xf]:checked').value,grid:$('xg').checked,names:$('xn').checked,pins:$('xp').checked,fleets:$('xfm').checked,ship:$('xh').checked,front:$('xfl').checked,mode:document.querySelector('[name=xm]:checked').value,fx,fy,nx:Math.round(+$('xnx').value||0),ny:Math.round(+$('xny').value||0)};
  const b=exportBounds(o.area),cols=b.c1-b.c0+1,rows=b.r1-b.r0+1,dx=+$('xdx').value||0,dy=+$('xdy').value||0;if(dx&&cols+dx>0)o.fx=fx*cols/(cols+dx);if(dy&&rows+dy>0)o.fy=fy*rows/(rows+dy);return o};
 const info=()=>{const el=$('xInfo');if(!el)return;const o=read(),z=exportSize(o),mp=z.w*z.h/1e6;$('xCalNow').textContent=`width ${pct(o.fx)}, height ${pct(o.fy)}`;el.textContent=`${z.w.toLocaleString()} × ${z.h.toLocaleString()} px (${mp.toFixed(1)} megapixels).${mp>16?' Too large for most phones and tablets; use Half on those.':''}${Math.max(z.w,z.h)>10000?' Roll20 shrinks images wider or taller than 10,000 px.':''}`};
 const p=dialog('Export the star chart',body,[{label:'Cancel',cls:'alt',value:null},{label:'Make image',value:read}]);setTimeout(()=>{info();$('dlgBody').addEventListener('change',info);$('dlgBody').addEventListener('input',info);$('xReset').onclick=()=>{fx=1;fy=1;$('xdx').value=0;$('xdy').value=0;info()}},0);
 const o=await p;if(!o)return;DB.exportOpts=o;persist();const z=exportSize(o);if(z.w*z.h>120e6)return toast('That image is too large to make. Choose Half or Quarter.');
 toast('Drawing the map…',true);await new Promise(r=>setTimeout(r,60));
 let out;try{out=renderExport(o)}catch(e){hideToast();return toast('This device could not draw an image that large. Choose Half or Quarter.')}
 const blob=await new Promise(r=>out.canvas.toBlob(r,o.fmt==='jpg'?'image/jpeg':'image/png',.9));hideToast();if(!blob)return toast('This device could not finish the image. Choose a smaller size.');
 if(exportURL)URL.revokeObjectURL(exportURL);exportURL=URL.createObjectURL(blob);const mb=blob.size/1048576,units=n=>Math.round(n/70*1000)/1000,pcUnit=Math.round(o.scale*1000)/1000;
 const name=`star-chart-${o.gm?'gm':'player'}-${today()}.${o.fmt}`;
 const how=o.mode==='grid'?`<b>In Roll20:</b> Page Settings → Grid on, type Hex (H), cell size ${o.scale}. Page size: type it in pixels, <b>${z.w} × ${z.h} px</b>, and let Roll20 convert. Drop the image on the Map layer and set its size to exactly <b>${z.w} × ${z.h} px</b> (right-click → Advanced → Set Dimensions), with its top-left corner on the page's top-left. If the far edges still drift, note how many hexes they are off and enter that under Drift correction, then export again.`
  :`<b>In Roll20:</b> Page Settings → Grid type Hex (H), cell height ${o.scale}, for tokens that snap to hexes; or turn the grid off and use the one in the image. Page size: type it in pixels, <b>${z.w} × ${z.h} px</b>, and let Roll20 convert (on a Hex (H) page its columns are narrower than 70 px, so the cell counts will not be whole numbers). Set Page Scale so 1 unit = ${pcUnit===1?'1 parsec':pcUnit+' parsec'}${o.scale!==1?' (or use cell size '+o.scale+')':''}. Drop the image on the Map layer, set its size to exactly <b>${z.w} × ${z.h} px</b> (right-click → Advanced → Set Dimensions) and put its top-left corner on the page's top-left. With the grid off, the ruler measures parsecs between hex centres and nothing can drift. With it on, check the far corner: if it drifts, note by how many hexes and enter that under Drift correction, then export again.`;
 await dialog('Map image ready',`<img src="${exportURL}" alt="Exported star chart" style="width:100%;border-radius:8px;border:1px solid var(--line2);background:#000">
  <p class="small" style="margin-top:10px"><b>${z.w.toLocaleString()} × ${z.h.toLocaleString()} px</b> · ${mb.toFixed(1)} MB${mb>20?' · over Roll20\'s 20 MB free-account limit (Plus allows 50 MB, Pro 100 MB); JPEG or Half size is smaller':''}</p>
  ${window.self===window.top?`<p><a class="btn" href="${exportURL}" download="${esc(name)}">Download ${esc(name)}</a></p>`:`<p class="small"><b>To save it:</b> right-click the image and choose Save image as, or on a phone or tablet press and hold it. Suggested name: ${esc(name)}</p>`}
  <p class="small">${how}</p>`,[{label:'Close',value:null}])}
$('exportBtn').onclick=exportDialog;

/* A world dropped into an uncharted hex. Whether anyone lives there depends on whose space it is:
   Kharak space is crowded, core worlds often settled, frontier and unclaimed space mostly empty. */
const INHABIT={hostile:.7,core:.55,shared:.4,frontier:.25,none:.12};
function inhabitChance(i){const t=T(i);if(!reg[i]||!t.group)return t.species&&reg[i]?INHABIT.frontier:INHABIT.none;if(t.relation==='hostile')return INHABIT.hostile;if(t.id==='frontier'||/frontier/i.test(t.name))return INHABIT.frontier;if(t.id==='accord'||/shared/i.test(t.name))return INHABIT.shared;return INHABIT.core}
function randomWorld(i){const r=Math.random,t=T(i),hostile=t.relation==='hostile',kharak=hostile||/kharak/i.test(t.species||''),lives=r()<inhabitChance(i);
 const star=['M','M','M','K','K','G','F','A'][(r()*8)|0],gas=r()<.62,used=new Set(DB.systems.map(y=>y.name.toLowerCase()));
 const uwp=genUWP(r,{star,pop:lives?'inhabited':'empty',kind:kharak&&lives?'kharak':'wild',hostility:50});
 return {i,name:genName(r,kharak?'kharak':r()<.3?'real':'mixed',used)||genName(r,'mixed',used),uwp,star,gas,scoop:gas?['safe','normal','normal','dangerous'][(r()*4)|0]:'',cap:false,kc:false,lore:false,
  note:lives?`Charted by the crew on ${longDate(DB.calendar.day)}.`:`An uninhabited system, charted by the crew on ${longDate(DB.calendar.day)}.`,gm:'',rev:true,zone:'',base:'Green',folder:'',relation:'',control:'',primary:lives?'':'Uninhabited',residents:[],disp:0,market:lives?'':'closed',strategic:'',visits:[]}}
