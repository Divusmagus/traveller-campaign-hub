/* Hex geometry, territories and world generation. Shared by every page. */
/* ---------- hex geometry (flat-top, odd columns shifted down) ---------- */
const S=14,H3=Math.sqrt(3)*S,WORLD=2048;
const COLS=Math.ceil((WORLD-S)/(1.5*S))+1,ROWS=Math.ceil(WORLD/H3),N=COLS*ROWS;
const CX=new Float32Array(N),CY=new Float32Array(N),QX=new Int16Array(N),QZ=new Int16Array(N);
for(let i=0;i<N;i++){const c=i%COLS,r=(i/COLS)|0;CX[i]=S+c*1.5*S;CY[i]=H3/2+r*H3+(c&1?H3/2:0);QX[i]=c;QZ[i]=r-((c-(c&1))>>1)}
const hexDist=(a,b)=>{const dx=QX[a]-QX[b],dz=QZ[a]-QZ[b];return Math.max(Math.abs(dx),Math.abs(dz),Math.abs(dx+dz))};
const pad=n=>String(n).padStart(2,'0');
const hexCode=i=>pad(i%COLS+1)+pad(((i/COLS)|0)+1);
function hexAt(x,y){const c0=Math.round((x-S)/(1.5*S));let best=-1,bd=1e9;for(let c=c0-1;c<=c0+1;c++){if(c<0||c>=COLS)continue;const r0=Math.round((y-H3/2-(c&1?H3/2:0))/H3);for(let r=r0-1;r<=r0+1;r++){if(r<0||r>=ROWS)continue;const i=r*COLS+c,d=(CX[i]-x)**2+(CY[i]-y)**2;if(d<bd){bd=d;best=i}}}return best}
const CO=[0,1,2,3,4,5].map(k=>[Math.cos(k*Math.PI/3)*S,Math.sin(k*Math.PI/3)*S]);
const NB=new Int32Array(N*6);
for(let i=0;i<N;i++)for(let k=0;k<6;k++){const a=(30+60*k)*Math.PI/180,nx=CX[i]+H3*Math.cos(a),ny=CY[i]+H3*Math.sin(a);let j=hexAt(nx,ny);if(j<0||Math.abs(CX[j]-nx)>1||Math.abs(CY[j]-ny)>1)j=-1;NB[i*6+k]=j}
function addHex(p,i){p.moveTo(CX[i]+CO[0][0],CY[i]+CO[0][1]);for(let k=1;k<6;k++)p.lineTo(CX[i]+CO[k][0],CY[i]+CO[k][1]);p.closePath()}
function addEdge(p,i,k){const a=CO[k],b=CO[(k+1)%6];p.moveTo(CX[i]+a[0],CY[i]+a[1]);p.lineTo(CX[i]+b[0],CY[i]+b[1])}
function within(start,radius){const seen=new Map([[start,0]]),q=[start];while(q.length){const i=q.shift(),d=seen.get(i);if(d>=radius)continue;for(let k=0;k<6;k++){const j=NB[i*6+k];if(j>=0&&!seen.has(j)){seen.set(j,d+1);q.push(j)}}}return seen}

/* ---------- territories traced from the reference map (map pixels, 2048 square) ---------- */
const ell=(cx,cy,rx,ry)=>Array.from({length:20},(_,k)=>[cx+rx*Math.cos(k*Math.PI/10),cy+ry*Math.sin(k*Math.PI/10)]);
const REG=[
 {id:'none',sp:'Independent',name:'Unclaimed space',who:'No government',realm:0},
 {id:'accord',sp:'Accord',name:'Accord space',who:'Accord territory',realm:1,fill:'rgba(4,8,12,.58)',polys:[[[560,300],[515,215],[540,130],[610,85],[720,55],[830,75],[895,135],[905,215],[875,270],[960,300],[1060,320],[1180,300],[1320,320],[1420,380],[1500,420],[1600,410],[1720,440],[1820,490],[1880,560],[1890,660],[1850,740],[1760,790],[1660,830],[1590,880],[1470,890],[1380,860],[1290,840],[1230,810],[1160,830],[1110,890],[1040,930],[960,950],[890,990],[840,1040],[770,1040],[720,990],[700,900],[715,820],[690,740],[670,650],[640,560],[620,470],[595,390]]]},
 {id:'south',sp:'Human-Hocek Pact',name:'Hocek and Human Shared Space',who:'Human-Hocek Pact',realm:2,fill:'rgba(4,8,12,.6)',label:[1258,1078,'Hocek and Human\nShared Space',34],polys:[[[905,1060],[980,1005],[1090,985],[1200,1020],[1300,1015],[1450,1030],[1560,1065],[1605,1150],[1585,1240],[1640,1290],[1720,1330],[1700,1385],[1620,1415],[1500,1425],[1400,1465],[1300,1505],[1200,1535],[1120,1495],[1050,1435],[990,1385],[945,1320],[915,1250],[900,1150]]]},
 {id:'kharak',sp:'Kharak',name:'Kharak Empire',who:'Kharak Empire · enemy of the Accord and the Pact',realm:3,fill:'rgba(150,18,26,.46)',red:true,label:[310,800,'Kharak Empire',60],polys:[[[0,545],[120,535],[260,550],[390,565],[480,595],[560,650],[630,700],[665,770],[650,840],[600,895],[520,945],[420,970],[300,995],[200,1025],[100,1055],[0,1075]],ell(285,1115,95,100)]},
 {id:'ilyr',sp:'Ilyr',name:'Ilyr Core Worlds',who:'Ilyr · Accord member',realm:1,fill:'rgba(18,26,40,.55)',label:[728,158,'Ilyr Core Worlds',26,.22],cap:'Ilyr Homeworld',polys:[[[575,128],[650,95],[760,100],[860,160],[885,205],[860,238],[790,240],[705,222],[665,170],[580,160]]]},
 {id:'dorrak',sp:'Dorrak',name:'Dorrak Core World',who:'Dorrak · Accord member',realm:1,fill:'rgba(16,24,30,.55)',label:[745,420,'Dorrak Core World',24],cap:'Dorrak Homeworld',polys:[[[600,318],[700,315],[740,378],[820,388],[935,385],[930,598],[860,600],[845,535],[780,505],[690,505],[650,470],[612,410]]]},
 {id:'veyrin',sp:'Veyrin',name:'Veyrin Core World',who:'Veyrin · Accord member',realm:1,fill:'rgba(16,58,38,.5)',label:[725,543,'Veyrin\nCore World',23],cap:'Veyrin Homeworld',polys:[[[682,505],[780,505],[845,535],[862,600],[850,640],[800,662],[720,680],[690,625],[672,560]]]},
 {id:'talarin',sp:'Talarin',name:'Talarin Core Worlds',who:'Talarin · Accord member',realm:1,fill:'rgba(14,38,44,.5)',label:[985,518,'Talarin\nCore Worlds',24],cap:'Talarin Homeworld',polys:[[[935,385],[985,372],[1150,415],[1160,560],[1180,670],[1050,720],[960,690],[880,640],[862,600],[930,598]]]},
 {id:'avari',sp:'Avari',name:'Avari Core World',who:'Avari · broke with the Accord and joined the Human-Hocek Pact',realm:1,fill:'rgba(12,44,32,.5)',label:[868,770,'Avari Core World',24],cap:'Avari Homeworld',polys:[[[720,680],[800,662],[880,640],[960,690],[1050,720],[1080,800],[1110,880],[1110,920],[1040,935],[960,955],[890,995],[840,1045],[770,1045],[722,990],[702,900],[716,820],[700,740]]]},
 {id:'selyri',sp:'Selyri',name:'Selyri Core Worlds',who:'Selyri · Accord member',realm:1,fill:'rgba(12,28,42,.5)',label:[1205,770,'Selyri Core Worlds',24],cap:'Selyri Homeworld',polys:[[[1050,720],[1180,670],[1300,690],[1400,760],[1440,800],[1435,870],[1380,860],[1290,840],[1230,810],[1160,830],[1110,880],[1080,800]]]},
 {id:'nimiri',sp:'Nimiri',name:'Nimiri Core Worlds',who:'Nimiri · Accord member',realm:1,fill:'rgba(24,24,46,.5)',label:[1470,808,'Nimiri\nCore Worlds',22],cap:'Nimiri Homeworld',polys:[[[1440,790],[1550,775],[1640,820],[1655,890],[1590,905],[1470,895],[1435,870]]]},
 {id:'human',sp:'Human',name:'Human Core Worlds',who:'Human-Hocek Pact',realm:2,fill:'rgba(12,20,36,.55)',label:[1120,1285,'Human Core\nWorlds',34],cap:'Sol',polys:[[[945,1310],[1010,1270],[1110,1240],[1240,1232],[1340,1240],[1335,1380],[1360,1455],[1300,1505],[1200,1535],[1120,1495],[1050,1435],[990,1385]]]},
 {id:'hocek',sp:'Hocek',name:'Hocek Core Worlds',who:'Human-Hocek Pact',realm:2,fill:'rgba(26,20,34,.55)',label:[1437,1305,'Hocek Core\nWorlds',34],cap:'Iota Horologii',polys:[[[1340,1240],[1450,1250],[1585,1245],[1640,1290],[1720,1330],[1700,1385],[1620,1415],[1500,1425],[1400,1465],[1360,1455],[1335,1380]]]},
 {id:'serathi',sp:'Serathi',name:'Serathi space',who:'Serathi · Accord establishment',realm:1,fill:'rgba(30,26,44,.5)',polys:[[[1160,320],[1320,325],[1420,385],[1440,470],[1420,560],[1330,600],[1190,620],[1165,560],[1155,420]]]},
 {id:'qesh',sp:'Qesh',name:'Qesh space',who:'Qesh · Accord establishment',realm:1,fill:'rgba(34,30,18,.5)',polys:[[[1190,625],[1330,600],[1420,620],[1520,650],[1640,645],[1660,700],[1650,800],[1600,820],[1560,778],[1440,790],[1400,758],[1300,688],[1185,668]]]},
 {id:'othari',sp:'Othari',name:'Othari space',who:'Othari · Accord establishment',realm:1,fill:'rgba(20,30,34,.5)',polys:[[[1420,385],[1500,420],[1600,412],[1660,440],[1680,560],[1640,640],[1520,650],[1420,620],[1420,560],[1440,470]]]},
 {id:'velkari',sp:'Velkari',name:'Velkari space',who:'Velkari · Accord establishment',realm:1,fill:'rgba(36,24,30,.5)',polys:[[[1660,440],[1720,440],[1820,490],[1880,560],[1890,660],[1850,740],[1760,790],[1660,830],[1650,800],[1660,700],[1640,640],[1680,560]],[[1880,380],[1990,330],[2048,340],[2048,900],[1960,940],[1860,900],[1800,820],[1890,660],[1890,520]]]},
 {id:'frontier',sp:'Accord',name:'Accord frontier',who:'Accord frontier · thinly settled',realm:1,fill:'rgba(14,20,26,.34)',polys:[
  [[900,250],[1000,190],[1150,160],[1350,150],[1550,200],[1700,250],[1830,300],[1880,380],[1890,520],[1820,490],[1720,440],[1600,410],[1500,420],[1420,380],[1320,320],[1180,300],[1060,320],[960,300],[880,270]],
  [[1600,880],[1660,830],[1760,790],[1850,740],[1860,900],[1960,940],[1900,1050],[1780,1080],[1680,1040],[1620,960]],
  [[420,200],[500,120],[560,60],[650,30],[760,20],[880,60],[960,130],[1000,190],[900,250],[875,270],[905,215],[895,135],[830,75],[720,55],[610,85],[540,130],[515,215],[560,300],[595,390],[620,470],[560,470],[480,380],[430,290]]]}
];
REG.forEach((r,k)=>r.k=k);
const byId=Object.fromEntries(REG.map(r=>[r.id,r]));
function inPoly(x,y,P){let o=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)o=!o}return o}
const TRACED=new Uint8Array(N);
const ORDER=['ilyr','veyrin','dorrak','talarin','avari','selyri','nimiri','serathi','othari','qesh','velkari','human','hocek','kharak','south','frontier','accord'];
for(let i=0;i<N;i++)for(const id of ORDER){const R=byId[id];if(R.polys.some(P=>inPoly(CX[i],CY[i],P))){TRACED[i]=R.k;break}}
/* the first traced map, before the other Accord species and the frontier were added; used to upgrade saved campaigns */
const TRACED_V1=new Uint8Array(N);
for(let i=0;i<N;i++)for(const id of ['ilyr','veyrin','dorrak','talarin','avari','selyri','nimiri','human','hocek','kharak','south','accord']){const R=byId[id];if(R.polys.some(P=>inPoly(CX[i],CY[i],P))){TRACED_V1[i]=R.k;break}}
let reg=TRACED.slice();
const realm=i=>REG[reg[i]].realm;
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const HEX='0123456789ABCDEFGHJ',fromHex=c=>HEX.indexOf(String(c).toUpperCase());
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const UWP_RE=/^[A-EX][0-9A-F]{6}-[0-9A-HJ]$/;
const parts=u=>({port:u[0],size:fromHex(u[1]),atmo:fromHex(u[2]),hydro:fromHex(u[3]),pop:fromHex(u[4]),gov:fromHex(u[5]),law:fromHex(u[6]),tech:fromHex(u[8])});
function tradeCodes(p){if(!p)return [];const a=[];if(p.atmo>=4&&p.atmo<=9&&p.hydro>=4&&p.hydro<=8&&p.pop>=5&&p.pop<=7)a.push('Ag');if(!p.size&&!p.atmo&&!p.hydro)a.push('As');if(!p.pop)a.push('Ba');if(p.atmo>=2&&!p.hydro)a.push('De');if(p.atmo>=10&&p.hydro>=1)a.push('Fl');if(p.size>=6&&p.size<=8&&[5,6,8].includes(p.atmo)&&p.hydro>=5&&p.hydro<=7)a.push('Ga');if(p.pop>=9)a.push('Hi');if(p.tech>=12)a.push('Ht');if(p.atmo<=1&&p.hydro>=1)a.push('Ic');if([0,1,2,4,7,9].includes(p.atmo)&&p.pop>=9)a.push('In');if(p.pop>=1&&p.pop<=3)a.push('Lo');if(p.pop&&p.tech<=5)a.push('Lt');if(p.atmo<=3&&p.hydro<=3&&p.pop>=6)a.push('Na');if(p.pop>=4&&p.pop<=6)a.push('Ni');if(p.atmo>=2&&p.atmo<=5&&p.hydro<=3)a.push('Po');if([6,8].includes(p.atmo)&&p.pop>=6&&p.pop<=8&&p.gov>=4&&p.gov<=9)a.push('Ri');if(!p.atmo)a.push('Va');if(p.hydro>=10)a.push('Wa');return a}
const TRADE_CODE_NAMES={Ag:'Agricultural',As:'Asteroid',Ba:'Barren',De:'Desert',Fl:'Fluid oceans',Ga:'Garden',Hi:'High population',Ht:'High tech',Ic:'Ice-capped',In:'Industrial',Lo:'Low population',Lt:'Low tech',Na:'Non-agricultural',Ni:'Non-industrial',Po:'Poor',Ri:'Rich',Va:'Vacuum',Wa:'Water world'};
const STAR_COL={M:'#ff9a6b',K:'#ffc27a',G:'#fff1b8',F:'#f4f6ff',A:'#cfe0ff',B:'#9fc2ff',BD:'#b0735a'};
const STAR_NAME={M:'Red dwarf (M)',K:'Orange (K)',G:'Yellow (G)',F:'Yellow-white (F)',A:'White (A)',B:'Blue-white (B)',BD:'Brown dwarf'};
const ATMO=['None','Trace','Very thin, tainted','Very thin','Thin','Thin, tainted','Standard','Standard, tainted','Dense','Dense, tainted','Exotic','Corrosive','Insidious','Very dense','Low','Unusual'];
const GOV=['None','Company or corporation','Participating democracy','Self-perpetuating oligarchy','Representative democracy','Feudal technocracy','Captive government','Balkanised','Civil service bureaucracy','Impersonal bureaucracy','Charismatic dictator','Non-charismatic leader','Charismatic oligarchy','Religious dictatorship','Religious autocracy','Totalitarian oligarchy'];
const PORT={A:'Excellent',B:'Good',C:'Routine',D:'Poor',E:'Frontier',X:'None'};

/* names */
const SA=['Ka','Ve','Tor','Ish','Al','Mer','Sy','Dra','Or','Qua','Lin','Ze','Ha','Cor','Ny','Ru','Thal','Ves','Bel','Eri','Gal','Mo','Pra','Sel','Ul','Xan','Ira','Dun','Fen','Kel','Aur','Tes','Vor','Lu','Sa','Ob','Ce','Ry'];
const SB=['ra','nis','dor','eth','ion','ara','os','une','ax','ira','el','ova','is','an','ul','ith','ar','em','ys','on','ea','or','ix','ane'];
const KA=['Kh','Gr','Zar','Vok','Kra','Dro','Thr','Ush','Gor','Rak','Skar','Mok'];
const KB=['ak','uz','oth','ar','esh','ok','ul','az','ath','rag','uun'];
const AA=['Thra','Khe','Vae','Oru','Zha','Iri','Sae','Qor','Tey','Vho','Nyr','Axa','Elo','Kha','Zei','Uru','Shen','Yra','Xil','Dru'];
const AB=['veth','rion','thara','kesh','lune','vaar','qeth','nara','zhal','thex','mora','syr','voss','kira','tul','yeth','resh','cora','drax','hane'];
const REAL_STARS=['Betelgeuse','Rigel','Bellatrix','Saiph','Mintaka','Alnilam','Alnitak','Meissa','Adhara','Wezen','Aludra','Mirzam','Naos','Canopus','Achernar','Hadar','Acrux','Mimosa','Spica','Antares','Shaula','Sargas','Nunki','Deneb','Sadr','Albireo','Enif','Markab','Scheat','Mirach','Almach','Elnath','Alhena','Algieba','Dubhe','Alkaid','Kochab','Pherkad','Eltanin','Rastaban','Thuban','Izar','Sheliak','Sulafat','Tarazed','Matar','Hatsya','Menkib','Kornephoros','Rasalgethi','Vindemiatrix','Peacock','Sadalmelik','Sadalsuud','Skat','Nashira','Sualocin','Homam','Sadalbari','Polaris','Gienah','Kaus Australis'];
function genName(r,mode,used){const one=a=>a[(r()*a.length)|0];
 for(let t=0;t<200;t++){let n;
  if(mode==='kharak'){const b=one(KB);n=one(KA)+b;if(r()<.25){const c=one(KB);if(c!==b)n+='-'+c}}
  else if(mode==='alien'){const b=one(AB);n=one(AA)+b;if(r()<.18){const c=one(AB);if(c!==b)n+='-'+c}}
  else if(mode==='real')n=one(REAL_STARS);
  else if(mode==='world')n=(r()<.12?'New ':'')+one(SA)+one(SB)+(r()<.15?one(SB):'');
  else n=r()<.1?one(REAL_STARS):one(SA)+one(SB)+(r()<.18?one(SB):'');
  if(!used.has(n.toLowerCase())){used.add(n.toLowerCase());return n}}
 return mode==='real'?'':'Survey '+(used.size+1)}

/* UWP generation, following the hub's generator, plus capitals and Kharak worlds */
function genUWP(r,o={}){const d6=()=>1+((r()*6)|0),dice=()=>d6()+d6(),choose=a=>a[(r()*a.length)|0];
 const host=o.hostility??50,star=o.star||'G',popMode=o.pop||'random',tech=o.tech||'random';
 const extreme=r()<Math.abs(host-50)/75;
 let size=clamp(dice()-2,0,10),atmo=clamp(dice()-7+size,0,15),hydro=clamp(dice()-7+size-(atmo<=1||atmo>=10?4:0),0,10);
 if(host>50&&extreme){atmo=choose([0,1,2,10,11,12,13,14,15]);hydro=choose([0,0,1,2,3])}
 if(host<50&&extreme){size=5+((r()*5)|0);atmo=5+((r()*4)|0);hydro=4+((r()*5)|0)}
 if(!size){atmo=0;hydro=0}
 let pop=clamp(dice()-2,0,10);
 if(o.kind==='wild')pop=Math.max(0,pop-4);
 if(popMode==='empty')pop=0;if(popMode==='inhabited')pop=Math.max(1,pop);
 if(star==='BD'&&pop>0&&r()<.7)pop=clamp(pop,1,5);
 if(o.kind==='cap'){size=clamp(4+d6(),5,9);atmo=clamp(4+d6()%4,5,8);hydro=clamp(3+d6(),4,8);pop=clamp(7+d6()%3,8,10)}
 let gov=pop?clamp(dice()-7+pop,0,15):0,law=pop?clamp(dice()-7+gov,0,15):0;
 let port=pop===0?choose(['X','X','E','D']):choose(['A','B','C','C','D','E','X']);
 if(o.kind==='cap')port='A';
 let tl=clamp(d6()+({A:6,B:4,C:2,X:-4}[port]||0)+(size<=1?2:0)+(atmo<=3||atmo>=10?1:0)+(pop>=9?2:pop===0?-2:0)+(gov===0?1:0)+(tech==='high'?3:tech==='low'?-3:0)+(o.kind==='kharak'?2:0),0,15);
 if(o.kind==='cap')tl=Math.max(tl,12);
 if(!pop){gov=law=tl=0}
 if(star==='M'&&atmo>=4&&atmo<=9&&hydro>=4&&hydro<=8&&pop>=5&&pop<=7)hydro=3;
 return port+HEX[size]+HEX[atmo]+HEX[hydro]+HEX[pop]+HEX[gov]+HEX[law]+'-'+HEX[tl]}

/* distance from Kharak space, in hexes (0 inside it) */
function frontDist(regArr,isHostile=k=>REG[k]&&REG[k].realm===3){const fd=new Uint8Array(N).fill(255),q=[];for(let i=0;i<N;i++)if(isHostile(regArr[i])){fd[i]=0;q.push(i)}
 for(let h=0;h<q.length;h++){const i=q[h];if(fd[i]>=8)continue;for(let k=0;k<6;k++){const j=NB[i*6+k];if(j>=0&&fd[j]===255){fd[j]=fd[i]+1;q.push(j)}}}return fd}
function nearestIn(x,y,k){let best=-1,bd=1e12;for(let i=0;i<N;i++){if(TRACED[i]!==k)continue;const d=(CX[i]-x)**2+(CY[i]-y)**2;if(d<bd){bd=d;best=i}}return best}
const CAP_AT={serathi:[1290,500,'Serathi Homeworld'],othari:[1550,560,'Othari Homeworld'],qesh:[1430,725,'Qesh Homeworld'],velkari:[1800,660,'Velkari Homeworld']};
const CAPS={ilyr:'Ilyr Homeworld',dorrak:'Dorrak Homeworld',veyrin:'Veyrin Homeworld',talarin:'Talarin Homeworld',avari:'Avari Homeworld',selyri:'Selyri Homeworld',nimiri:'Nimiri Homeworld',human:'Sol',hocek:'Iota Horologii'};
const LORE_WORLDS=[
 ['Teyara',735,862,'avari','A876965-E','K',true,'Alpha Hydrae. Gateway to the Avari core worlds and site of the Battle of Teyara.'],
 ['Alpha Centauri',1195,1345,'human','B545756-D','G',true,'First system reached by a human Jump probe, 2125.'],
 ['Tau Ceti',1020,1360,'human','A766786-D','G',true,'Tau Ceti II, called Eirene. A major human world of millions, founded 2132.'],
 ['Epsilon Eridani',1245,1445,'human','B557665-C','K',true,'Early extrasolar colony from the 2130s.'],
 ['61 Cygni',1040,1420,'human','C543654-C','K',true,'Early extrasolar colony from the 2130s.'],
 ['82 Eridani',1125,1475,'human','B676743-C','G',true,'Early extrasolar colony from the 2130s.'],
 ['Beta Hydri',1285,1300,'human','C744655-C','G',true,'Early extrasolar colony from the 2130s.'],
 ['Pi³ Orionis',1200,1130,'south','A868976-D','F',true,'One of the first mixed Human-Hocek societies; an economic core of both civilizations.'],
 ['Chi Orionis',1335,1105,'south','A766886-D','G',true,'Mixed Human-Hocek system and a center of commerce and transport.'],
 ['Kethra',1590,1315,'hocek','B78A775-C','K',true,'Tectonically active world. Site of the Velesh-Kor Disaster of 2209.']];
const CAP_NOTES={'Sol':"Earth, humanity's largest cultural and political center. Includes Luna, Mars and Europa's Thalassa Station.",'Iota Horologii':'The Hocek homeworld, where humanity made first contact.'};

/* One complete starting map. Seeded, so it is the same for everyone. */
function generateWorlds(){const r=mulberry(20261203),used=new Set(),list=[],byHex=new Map(),fd=frontDist(TRACED);
 const pickW=(a,w)=>{let t=w.reduce((x,y)=>x+y,0)*r();for(let k=0;k<a.length;k++){if((t-=w[k])<0)return a[k]}return a[0]};
 function add(i,kind,name){const R=REG[TRACED[i]],star=kind==='cap'?pickW(['G','K','F'],[3,2,1]):pickW(['M','K','G','F','A','B','BD'],[40,25,15,10,5,3,2]),gas=r()<.62;
  const y={i,name:name||genName(r,kind==='kharak'?'kharak':'mixed',used),uwp:genUWP(r,{kind,star}),star,gas,scoop:gas?pickW(['safe','normal','dangerous'],[1,2,1]):'',cap:kind==='cap',kc:false,lore:false,note:'',gm:'',rev:false,zone:'',base:r()<.05?'Amber':'Green',folder:'',
   relation:R.realm===3?'hostile':(R.realm===2||R.id==='avari')?'friendly':'neutral',control:R.sp,primary:R.realm===2&&R.id==='south'?(r()<.5?'Human':'Hocek'):R.sp,residents:[],disp:0,market:'legal',
   strategic:kind==='cap'?'Core':R.realm===0?'Frontier':fd[i]<=3?'Frontline':'Interior',visits:[]};
  if(name)used.add(name.toLowerCase());const old=byHex.get(i);if(old)list.splice(list.indexOf(old),1,y);else list.push(y);byHex.set(i,y);return y}
 for(let i=0;i<N;i++){const rr=REG[TRACED[i]].realm,p=rr===0?.04:rr===3?.17:.2;if(r()<p)add(i,rr===3?'kharak':rr===0?'wild':'normal')}
 for(const id in CAPS){const R=byId[id];const i=nearestIn(R.label[0],R.label[1]+(R.label[2].includes('\n')?52:30),R.k);const y=add(i,'cap',CAPS[id]);y.lore=true;y.note=CAP_NOTES[y.name]||'Homeworld placeholder. Give it its real name when you have one.';if(y.name==='Sol'){y.uwp='A867A77-E';y.star='G'}if(y.name==='Iota Horologii'){y.uwp='A777A86-D';y.star='F'}}
 for(const id in CAP_AT){const [x,y0,name]=CAP_AT[id],i=nearestIn(x,y0,byId[id].k);const y=add(i,'cap',name);y.lore=true;y.note='Homeworld placeholder. Give it its real name when you have one.'}
 {const i=nearestIn(405,665,byId.kharak.k);const y=add(i,'cap','Kharak Homeworld');y.kc=true;y.relation='hostile';y.strategic='Core'}
 for(const [name,x,y0,rid,uwp,star,gas,note] of LORE_WORLDS){let i=nearestIn(x,y0,byId[rid].k);const old=byHex.get(i);if(old&&old.cap)i=NB[i*6+1];const y=add(i,'normal',name);Object.assign(y,{uwp,star,gas,scoop:gas?'normal':'',note,lore:true})}
 const tey=list.find(y=>y.name==='Teyara');tey.strategic='Frontline';
 for(const y of list)y.rev=!y.kc&&(y.cap||y.lore||hexDist(y.i,tey.i)<=8||TRACED[y.i]===byId.avari.k||REG[TRACED[y.i]].realm===2);
 return {systems:list,ship:tey.i}}

/* Upgrade a campaign saved before the expanded map: repaint untouched hexes, add worlds in newly claimed space, add the new homeworlds. */
function upgradeMap(db,regArr){const r=mulberry(4242),have=new Set(db.systems.map(y=>y.i)),used=new Set(db.systems.map(y=>y.name.toLowerCase()));let added=0;
 for(let i=0;i<N;i++){if(regArr[i]===TRACED_V1[i]&&TRACED[i]!==TRACED_V1[i])regArr[i]=TRACED[i];
  if(REG[TRACED_V1[i]].realm===0&&REG[TRACED[i]].realm===1&&!have.has(i)&&r()<.16){const R=REG[TRACED[i]],gas=r()<.62;db.systems.push({i,name:genName(r,'mixed',used),uwp:genUWP(r,{}),star:['M','K','G','F','A'][(r()*5)|0],gas,scoop:gas?'normal':'',cap:false,kc:false,lore:false,note:'',gm:'',rev:false,zone:'',base:'Green',folder:'',relation:'neutral',control:R.sp,primary:R.sp,residents:[],disp:0,market:'legal',strategic:'Frontier',visits:[]});have.add(i);added++}}
 for(const id in CAP_AT){const [x,y0,name]=CAP_AT[id];if(db.systems.some(y=>y.name===name))continue;const i=nearestIn(x,y0,byId[id].k),old=db.systems.findIndex(y=>y.i===i);const gas=r()<.62;const y={i,name,uwp:genUWP(r,{kind:'cap'}),star:'G',gas,scoop:gas?'normal':'',cap:true,kc:false,lore:true,note:'Homeworld placeholder. Give it its real name when you have one.',gm:'',rev:true,zone:'',base:'Green',folder:'',relation:'neutral',control:REG[byId[id].k].sp,primary:REG[byId[id].k].sp,residents:[],disp:0,market:'legal',strategic:'Core',visits:[]};if(old>=0)db.systems.splice(old,1,y);else db.systems.push(y)}
 for(const y of db.systems){const R=REG[TRACED[y.i]];if(['serathi','othari','qesh','velkari'].includes(R.id)&&y.control==='Accord'){y.control=R.sp;y.primary=R.sp}}
 db.mapV=2;return added}

/* Accord layout, map version 4: compact core territories for each Accord species, shared Accord space
 threading between them, and the whole Accord wrapped in frontier. Centred on each homeworld. */
const ACCORD_CORES=[['ilyr','Ilyr Homeworld',730,170,4],['dorrak','Dorrak Homeworld',740,430,4],['veyrin','Veyrin Homeworld',725,560,3],['talarin','Talarin Homeworld',1000,520,4],['avari','Avari Homeworld',860,800,6],['selyri','Selyri Homeworld',1220,780,4],['nimiri','Nimiri Homeworld',1530,850,3],['serathi','Serathi Homeworld',1290,480,5],['othari','Othari Homeworld',1550,550,4],['qesh','Qesh Homeworld',1420,700,4],['velkari','Velkari Homeworld',1820,640,7]];
function accordLayout(db,regArr){const kOf=id=>db.terr.findIndex(t=>t.id===id),acc=kOf('accord'),fr=kOf('frontier');if(acc<0||fr<0)return 0;
 const base=new Uint8Array(N);for(let i=0;i<N;i++){const R=REG[TRACED[i]];if(R.realm===1&&R.id!=='frontier')base[i]=1}
 const mine=new Set(ACCORD_CORES.map(c=>c[0]).concat(['accord','frontier']));
 for(let i=0;i<N;i++){const t=db.terr[regArr[i]];if(t&&mine.has(t.id))regArr[i]=0}
 for(let i=0;i<N;i++)if(base[i])regArr[i]=acc;
 const noise=i=>(((i+1)*2654435761)>>>0)%3-1,cores=[];
 for(const [id,name,x,y,r0] of ACCORD_CORES){const k=kOf(id);if(k<0)continue;const home=db.systems.find(s=>s.name===name),c=home?home.i:hexAt(x,y);let r=r0;
  if(id==='avari'){const tey=db.systems.find(s=>s.name==='Teyara');if(tey)r=Math.max(r,hexDist(c,tey.i)+1)}cores.push({k,c,r})}
 for(let i=0;i<N;i++){if(!base[i])continue;let best=null,bs=9;for(const o of cores){const d=hexDist(o.c,i);if(d>o.r+noise(i+o.c))continue;const sc=d/o.r;if(sc<bs){bs=sc;best=o}}if(best)regArr[i]=best.k}
 /* frontier: up to five hexes out from Accord space, keeping a gap of two hexes from Pact and Kharak territory */
 const foreign=new Uint8Array(N).fill(255),q=[];for(let i=0;i<N;i++){const t=db.terr[regArr[i]];if(t&&t.group&&t.group!=='Accord'){foreign[i]=0;q.push(i)}}
 for(let h=0;h<q.length;h++){const i=q[h];if(foreign[i]>=2)continue;for(let k=0;k<6;k++){const j=NB[i*6+k];if(j>=0&&foreign[j]===255){foreign[j]=foreign[i]+1;q.push(j)}}}
 const dist=new Uint8Array(N).fill(255),q2=[];for(let i=0;i<N;i++)if(base[i]){dist[i]=0;q2.push(i)}let added=0;const fresh=[];
 for(let h=0;h<q2.length;h++){const i=q2[h];if(dist[i]>=6)continue;for(let k=0;k<6;k++){const j=NB[i*6+k];if(j<0||dist[j]!==255)continue;dist[j]=dist[i]+1;if(regArr[j]!==0||foreign[j]<=2||dist[j]>5+noise(j)){continue}regArr[j]=fr;fresh.push(j);q2.push(j)}}
 /* thinly settled worlds in newly charted frontier */
 const r=mulberry(9001),have=new Set(db.systems.map(y=>y.i)),used=new Set(db.systems.map(y=>y.name.toLowerCase()));
 for(const i of fresh){if(have.has(i)||r()>=.12)continue;const gas=r()<.62;db.systems.push({i,name:genName(r,'mixed',used),uwp:genUWP(r,{kind:'wild'}),star:['M','M','K','G','F'][(r()*5)|0],gas,scoop:gas?'normal':'',cap:false,kc:false,lore:false,note:'',gm:'',rev:false,zone:'',base:'Green',folder:'',relation:'',control:'',primary:'',residents:[],disp:0,market:'',strategic:'',visits:[]});added++}
 /* compact cores get a centred label with just the species name */
 const TINT={ilyr:'90,111,160',dorrak:'122,106,80',veyrin:'63,143,106',talarin:'160,88,58',avari:'47,143,128',selyri:'74,127,176',nimiri:'58,143,168',serathi:'125,90,168',qesh:'160,138,58',othari:'90,138,138',velkari:'160,90,120'};
 for(const [id] of ACCORD_CORES){const t=db.terr[kOf(id)];if(!t)continue;t.label=null;t.showLabel=true;t.fill=`rgba(${TINT[id]},.30)`;const sp=REG[byId[id].k].sp;t.name=sp+' Core Worlds';t.labelText=sp}
 const a=db.terr[acc];a.name='Accord space';a.desc='Shared Accord territory between the member core worlds';a.showLabel=false;a.fill='rgba(36,52,66,.30)';
 const f=db.terr[fr];f.name='Accord frontier';f.desc='Accord frontier · thinly settled';f.showLabel=false;f.group='Accord';f.fill='rgba(26,36,46,.22)';
 db.mapV=4;return added}
/* the homeworlds' own names, given by the GM (December 2026) */
const HOMEWORLDS={'Avari Homeworld':['Avari','Vaelora','Vay-LOR-ah','The Land of Our Beginnings','Ancient shared homeland and exploratory heritage.'],
 'Dorrak Homeworld':['Dorrak','Kordun','KOR-dun','The Firm Ground','Solid, heavy-sounding name befitting their high-gravity world.'],
 'Selyri Homeworld':['Selyri','Ishala','Ish-AH-lah','Where We Gather','Flowing name reflecting their cooperative social nature.'],
 'Veyrin Homeworld':['Veyrin','Tiravel','TEER-ah-vel','The Open Lands','Light, quick-sounding name.'],
 'Ilyr Homeworld':['Ilyr','Oruun','Oh-ROON','That Which Endures','Ancient, understated name befitting their exceptionally long-lived civilization.'],
 'Talarin Homeworld':['Talarin','Rhaegar','RAY-gar','The Ancestral Lands','Strong consonants reflecting their predatory ancestry and imperial history.'],
 'Nimiri Homeworld':['Nimiri','Nhalua','Nah-LOO-ah','The Living Waters','Flowing name suited to a world dominated by shallow seas.'],
 'Serathi Homeworld':['Serathi','Asethara','Ah-seh-THAR-ah','The Land Beneath the Sky','Refined name befitting a founding pillar of Accord diplomacy.'],
 'Qesh Homeworld':['Qesh','Uqesh','Oo-KESH','Our Dwelling',"Short, distinctive name with a shared linguistic root with the species' name."],
 'Othari Homeworld':['Othari','Dethorum','Deh-THOR-um','The Known World','Formal, measured name reflecting their ancient institutional traditions.'],
 'Velkari Homeworld':['Velkari','Aureth','AW-reth','The First Homeland','Prestigious-sounding name befitting one of the oldest Accord powers.'],
 'Kharak Homeworld':['Kharak','Kharuun','Kah-ROON','The Land That Bore Us','Harsh, guttural name with a shared ancestral root with Kharak.'],
 'Iota Horologii':['Hocek',"Esh'vara",'Esh-VAH-rah','The Place Where All Voices Meet','']};
function nameHomeworlds(db){let n=0;for(const y of db.systems||[]){const h=HOMEWORLDS[y.name];if(!h)continue;const [sp,name,say,mean,why]=h;
  const intro=sp==='Hocek'?`The Hocek homeworld, in the Iota Horologii system, where humanity made first contact.`:`Homeworld of the ${sp}.`;
  const old=String(y.note||'').replace(/Homeworld placeholder\. Give it its real name when you have one\.?/,'').replace('The Hocek homeworld, where humanity made first contact.','').trim();
  y.name=name;y.note=`${intro} Pronounced ${say}; its ancient name means “${mean}”.${old?' '+old:''}`;if(why&&!y.gm)y.gm='Naming: '+why;n++}
 return n}
