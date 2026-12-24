/* Lore pages: Races, Events, Technology and Handouts. Kept in DB.lorePages (DB.lore is the Timeline's history).
   A page is one 'lore' row. Its revealed sections are in x.secs; the GM-only part is x.gm
   ({notes, secs}), which the server strips before players receive the page. A hidden page
   (x.rev false) never reaches players at all. Players may add pages of their own with the
   "Add lore pages" permission; those have no hidden parts. */
const LORE_CATS=[
 {id:'races',page:'lore-races',label:'Races',one:'race',blurb:'The peoples of known space.'},
 {id:'events',page:'lore-events',label:'Events',one:'event',blurb:'Wars, rescues and turning points, told in depth.'},
 {id:'tech',page:'lore-tech',label:'Technology',one:'technology page',blurb:'Drives, weapons, psionics and the science behind them.'},
 {id:'handouts',page:'lore-handouts',label:'Handouts',one:'handout',blurb:'Documents, studies and briefings to read in full.'}];
const loreCat=id=>LORE_CATS.find(c=>c.id===id)||LORE_CATS[3];
const LORE_UI={sel:{},edit:null,all:''};
let linkLore=null;

const lorePages=()=>Array.isArray(DB.lorePages)?DB.lorePages:(DB.lorePages=[]);
const loreById=id=>lorePages().find(x=>x.id===id);
const loreByTitle=t=>{t=String(t||'').trim().toLowerCase();return lorePages().find(x=>(x.title||'').trim().toLowerCase()===t)};
const myUid=()=>NET.uid||'local';
/* a player may push a lore page that is new or their own */
function ownLore(id){const x=loreById(id),b=NET.base.get('lore:'+id);const owner=(x&&x.owner)||(b&&b.d&&b.d.owner);return !b||b.del?(!x||x.owner===myUid()):owner===myUid()}
const loreLink=id=>location.origin+location.pathname+'#lore/'+id;
const loreSecs=x=>{const a=(x.secs||[]).map(s=>({...s,hid:false})),b=gm()&&x.gm&&Array.isArray(x.gm.secs)?x.gm.secs.map(s=>({...s,hid:true})):[];return a.concat(b).sort((p,q)=>(p.o||0)-(q.o||0))};
const canEditLore=x=>gm()||(!!x&&x.owner===myUid()&&can('loreAdd'));

/* page text: paragraphs, "- " lists, "## " subheadings, **bold**, *italic*,
   [[3504]] or [[3504|words]] for a system, [[Page title]] or [[Page title|words]] for a lore page */
function loreText(t){
 const inline=s=>{s=esc(s);
  s=s.replace(/\[\[(\d{4})(?:\|([^\]]+))?\]\]/g,(m,h,w)=>{const i=hexFromCode(h);if(i<0)return w||h;const y=SBH.get(i),seen=y&&(gm()||y.rev),label=w||(seen?y.name:'hex '+h);return `<a class="lorelink sys" href="#chart/${h}">${label}</a>`});
  s=s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(m,t,w)=>{const p=loreByTitle(t.replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"'));return p&&(gm()||p.rev)?`<a class="lorelink" href="#lore/${esc(p.id)}">${w||t}</a>`:(w||t)});
  return s.replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\*([^*]+)\*/g,'<i>$1</i>')};
 return String(t||'').split(/\n{2,}/).map(b=>{b=b.trim();if(!b)return '';const ls=b.split('\n');
  if(ls.every(l=>/^\s*[-•]\s+/.test(l)))return '<ul>'+ls.map(l=>'<li>'+inline(l.replace(/^\s*[-•]\s+/,''))+'</li>').join('')+'</ul>';
  if(/^##\s+/.test(b))return '<h5>'+inline(b.replace(/^##\s+/,''))+'</h5>';
  return '<p>'+ls.map(inline).join('<br>')+'</p>'}).join('')}

function loreListHTML(cat){const q=LORE_UI.all||'',G=gm();
 const list=lorePages().filter(x=>x.cat===cat.id&&(G||x.rev)).sort((a,b)=>(a.title||'').localeCompare(b.title||''));
 return `<aside class="lorelist"><input type="search" class="loreq" placeholder="Search all lore" value="${esc(q)}" data-live="loreQ" aria-label="Search all lore and history">
  ${q.trim()?loreResultsHTML(q):`${G||can('loreAdd')?`<button class="btn small" data-act="loreNew">New ${esc(cat.one)}</button>`:''}
  <div class="lorenav">${list.map(x=>{const hs=G&&x.gm&&x.gm.secs?x.gm.secs.length:0;return `<button type="button" class="loreitem${LORE_UI.sel[cat.id]===x.id?' on':''}" data-act="loreSel" data-id="${esc(x.id)}"><b>${esc(x.title||'Untitled')}</b>${G&&!x.rev?'<span class="tagh">Hidden</span>':hs?`<span class="tagh part">${hs} hidden</span>`:''}${x.owner&&x.owner!=='gm'?'<span class="tagp">Player page</span>':''}</button>`}).join('')||'<p class="empty">No pages yet.</p>'}</div>`}</aside>`}

function loreReadHTML(x){const G=gm(),secs=loreSecs(x);
 return `<article class="lorepage"><div class="lorehead"><div><h2>${esc(x.title||'Untitled')}</h2>${G?`<p class="sub">${x.rev?'Players can see this page':'<span class="warn">Hidden from players</span>'}${x.owner&&x.owner!=='gm'?' · written by a player':''}</p>`:''}</div>
  <div class="acts">${G?`<button class="btn small ${x.rev?'alt':''}" data-act="loreRev">${x.rev?'Hide page':'Reveal page'}</button>`:''}${canEditLore(x)?'<button class="btn small alt" data-act="loreEdit">Edit</button>':''}<button class="btn small alt" data-act="loreCopy">Copy link</button>${G&&typeof r20On==='function'&&r20On()?'<button class="btn small alt" data-act="loreR20">Show in Roll20</button><button class="btn small alt" data-act="loreHandout">Create Roll20 handout</button>':''}</div></div>
  ${okPic(x.img)?`<img class="loreimg" src="${esc(x.img)}" alt="" loading="lazy" data-act="lorePic">`:''}
  ${secs.map(s=>`<section class="loresec${s.hid?' hid':''}">${s.hid?`<div class="hidbar"><span>Hidden from players</span><button class="btn small" data-act="loreSecRev" data-s="${esc(s.id)}">Reveal</button></div>`:G&&x.rev?`<button class="btn small alt hidbtn" data-act="loreSecHide" data-s="${esc(s.id)}" title="Hide this section from players">Hide</button>`:''}${s.h?`<h4>${esc(s.h)}</h4>`:''}${picsHTML(s.imgs)}${loreText(s.t)}</section>`).join('')||'<p class="empty">This page is empty.</p>'}
  ${G&&x.gm&&(x.gm.notes||'').trim()?`<section class="loresec gmnotes"><div class="hidbar"><span>GM notes · never shown to players</span></div>${loreText(x.gm.notes)}</section>`:''}</article>`}

function loreEditHTML(d){const G=gm(),cat=loreCat(d.cat);
 return `<article class="lorepage loreedit"><div class="lorehead"><h2>${d.isNew?'New '+esc(cat.one):'Edit page'}</h2></div>
  <div class="row"><label class="f grow">Title<input id="leT" value="${esc(d.title)}" maxlength="120"></label><label class="f">Tab<select id="leC">${LORE_CATS.map(c=>`<option value="${c.id}"${c.id===d.cat?' selected':''}>${esc(c.label)}</option>`).join('')}</select></label></div>
  <div class="row lepic"><label class="f grow">Top picture (optional)<input id="leI" value="${esc(d.img||'')}" placeholder="Paste a picture link, or upload one" maxlength="2000"></label><button class="btn small alt" data-act="leUpTop">Upload picture</button></div>
  <p class="muted small">Write in plain text. A blank line starts a new paragraph; start lines with "- " for a list and "## " for a subheading; **bold** and *italic* work. Link a system with [[3504]] or [[3504|its name]], and another lore page with [[Page title]].</p>
  ${d.secs.map((s,k)=>`<fieldset class="lesec${s.hid?' hid':''}" data-k="${k}"><div class="row"><label class="f grow">Section heading (optional)<input data-f="h" value="${esc(s.h||'')}" maxlength="120"></label>${G?`<label class="f">Players<select data-f="hid"><option value="0"${s.hid?'':' selected'}>Revealed</option><option value="1"${s.hid?' selected':''}>Hidden</option></select></label>`:''}</div>
   ${(s.imgs||[]).length?`<div class="lepics">${s.imgs.map((m,i)=>`<div class="lepic1"><img src="${esc(m.u)}" alt=""><input data-f="cap" data-i="${i}" value="${esc(m.c||'')}" placeholder="Caption (optional)" maxlength="200"><button class="btn small danger" data-act="leRmPic" data-k="${k}" data-i="${i}">Remove</button></div>`).join('')}</div>`:''}
   <textarea data-f="t" rows="${Math.min(18,Math.max(4,Math.ceil((s.t||'').length/90)+(s.t||'').split('\n').length))}">${esc(s.t||'')}</textarea>
   <div class="acts"><button class="btn small alt" data-act="leUpPic" data-k="${k}">Add picture</button><button class="btn small alt" data-act="leLinkPic" data-k="${k}">Add picture link</button><button class="btn small alt" data-act="leMove" data-k="${k}" data-d="-1" ${k?'':'disabled'}>Move up</button><button class="btn small alt" data-act="leMove" data-k="${k}" data-d="1" ${k<d.secs.length-1?'':'disabled'}>Move down</button><button class="btn small danger" data-act="leDelSec" data-k="${k}">Remove section</button></div></fieldset>`).join('')}
  <div class="acts"><button class="btn small alt" data-act="leAddSec">Add section</button>${G?'<button class="btn small alt" data-act="leAddSec" data-hid="1">Add hidden section</button>':''}</div>
  ${G?`<label class="f gmn">GM notes · never shown to players<textarea id="leN" rows="4">${esc(d.notes||'')}</textarea></label>`:''}
  <div class="acts end">${d.isNew?'':'<button class="btn danger" data-act="leDel">Delete page</button>'}<span class="sp"></span><button class="btn alt" data-act="leCancel">Cancel</button><button class="btn" data-act="leSave">${d.isNew&&G?'Save (hidden)':'Save'}</button></div></article>`}

function loreDraft(x,cat){return x?{id:x.id,isNew:false,cat:x.cat,title:x.title||'',img:x.img||'',notes:x.gm&&x.gm.notes||'',secs:loreSecs(x).map(s=>({id:s.id,h:s.h||'',t:s.t||'',hid:!!s.hid,imgs:(s.imgs||[]).map(m=>({...m}))}))}
 :{id:'lp'+uid(),isNew:true,cat,title:'',img:'',notes:'',secs:[{id:'s'+uid(),h:'',t:'',hid:false}]}}
function readLoreDraft(){const d=LORE_UI.edit;if(!d||!$('leT'))return d;d.title=$('leT').value;d.cat=$('leC').value;d.img=$('leI').value.trim();if($('leN'))d.notes=$('leN').value;
 document.querySelectorAll('.lesec').forEach(f=>{const s=d.secs[+f.dataset.k];if(!s)return;s.h=f.querySelector('[data-f=h]').value;s.t=f.querySelector('[data-f=t]').value;const h=f.querySelector('[data-f=hid]');if(h)s.hid=h.value==='1';f.querySelectorAll('[data-f=cap]').forEach(c=>{const m=(s.imgs||[])[+c.dataset.i];if(m)m.c=c.value})});return d}

function lorePageRender(cat){return ()=>{lorePages();const G=gm();
 let sel=LORE_UI.sel[cat.id],x=sel&&loreById(sel);if(x&&(x.cat!==cat.id||!(G||x.rev)))x=null;
 const ed=LORE_UI.edit&&LORE_UI.edit.cat===cat.id&&(LORE_UI.edit.isNew||LORE_UI.edit.id===sel)?LORE_UI.edit:null;
 view(cat.page,head(cat.label,cat.blurb+(G?' Hidden pages and sections never reach players.':''))+`<div class="lorewrap">${loreListHTML(cat)}${ed?loreEditHTML(ed):x?loreReadHTML(x):`<article class="lorepage"><p class="empty">${lorePages().some(y=>y.cat===cat.id&&(G||y.rev))?'Pick a page from the list.':G?'No pages here yet. Use New '+esc(cat.one)+' to write one.':'Nothing here yet.'}</p></article>`}</div>`)}}

function loreActs(cat){const sel=()=>loreById(LORE_UI.sel[cat.id]);return {
 loreQ(el){LORE_UI.all=el.value;const pos=el.selectionStart;render();const n=document.querySelector('#v-'+cat.page+' .loreq');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}},
 loreHit(el){const id=el.dataset.id;if(el.dataset.kind==='tl'){tlView='lore';tlSel=id;go('timeline');return}openLore(id)},
 loreClear(){LORE_UI.all='';render()},
 loreSel(el){if(LORE_UI.edit&&!LORE_UI.edit.isNew&&LORE_UI.edit.id!==el.dataset.id)LORE_UI.edit=null;LORE_UI.sel[cat.id]=el.dataset.id;render();const a=document.querySelector('#v-'+cat.page+' .lorepage');if(a&&innerWidth<900)a.scrollIntoView({block:'start'})},
 loreNew(){if(!(gm()||can('loreAdd')))return;LORE_UI.edit=loreDraft(null,cat.id);render()},
 loreEdit(){const x=sel();if(!x||!canEditLore(x))return;LORE_UI.edit=loreDraft(x);render()},
 async loreR20(){const x=sel();if(!x||!gm())return;const secs=loreSecs(x).filter(s=>!s.hid),plain=t=>String(t||'').replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g,'$2').replace(/\[\[([^\]]+)\]\]/g,'$1');
  const r=await dialog('Show in Roll20',`<p class="muted small">Posts a chat message everyone in Roll20 can see. Only sections players can see are listed.</p>${okPic(x.img)?'<label class="check"><input type="checkbox" id="r2img" checked> Page picture</label>':''}${secs.map((s,k)=>`<label class="check"><input type="checkbox" data-r2s="${k}" ${k===0?'checked':''}> ${esc(s.h||'Section '+(k+1))}</label>`).join('')}`,[{label:'Cancel',cls:'alt',value:null},{label:'Send',value:()=>[...document.querySelectorAll('[data-r2s]')].filter(e=>e.checked).map(e=>+e.dataset.r2s).concat($('r2img')&&$('r2img').checked?['img']:[])}]);
  if(!r||!r.length)return;
  const parts=r.filter(k=>k!=='img').map(k=>secs[k]).map(s=>(s.h?s.h+': ':'')+plain(s.t));r20Show(x.title||'Lore',(parts.join('\n\n')+'\n'+loreLink(x.id)).trim(),r.includes('img')?x.img:'')},
 /* the whole page as a Roll20 handout: what players can see in its notes, hidden sections and GM notes in its GM notes.
    The page's main picture is left out (the GM sets it as the handout's own picture); section pictures go in. */
 loreHandout(){const x=sel();if(!x||!gm())return;const pic=s=>(s.imgs||[]).filter(i=>i&&/^https:\/\//.test(i.u)).map(i=>`<p><img src="${esc(i.u)}" style="max-width:100%">${i.c?`<br><i>${esc(i.c)}</i>`:''}</p>`).join(''),
   sec=s=>(s.h?`<h3>${esc(s.h)}</h3>`:'')+hubLinkHTML(s.t||'')+pic(s),all=loreSecs(x);
  const body=all.filter(s=>!s.hid).map(sec).join('')+`<p><a href="${esc(loreLink(x.id))}">Open in the campaign hub</a></p>`,gmBody=[x.gm&&x.gm.notes?`<h3>GM notes</h3>${hubLinkHTML(x.gm.notes)}`:'',...all.filter(s=>s.hid).map(sec)].join('');
  r20Handout(x.title||'Lore',body,gmBody,!!x.rev,'','lore:'+x.id)},
 loreCopy(){const x=sel();if(!x)return;const u=loreLink(x.id);(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>toast('Link to '+(x.title||'this page')+' copied.'),()=>dialog('Link to this page',`<p>Copy this link:</p><input class="copyurl" readonly value="${esc(u)}" onfocus="this.select()">`,[{label:'Close',value:null}]))},
 loreRev(){if(!gmOK())return;const x=sel();if(!x)return;x.rev=!x.rev;commit((x.rev?'Revealed lore page ':'Hid lore page ')+x.title,true)},
 loreSecRev(el){if(!gmOK())return;const x=sel();if(!x||!x.gm)return;const k=(x.gm.secs||[]).findIndex(s=>s.id===el.dataset.s);if(k<0)return;const [s]=x.gm.secs.splice(k,1);x.secs=(x.secs||[]).concat(s).sort((a,b)=>(a.o||0)-(b.o||0));commit(`Revealed ${s.h?'"'+s.h+'"':'a section'} of ${x.title}`,!x.rev)},
 loreSecHide(el){if(!gmOK())return;const x=sel();if(!x)return;const k=(x.secs||[]).findIndex(s=>s.id===el.dataset.s);if(k<0)return;const [s]=x.secs.splice(k,1);x.gm=x.gm||{notes:'',secs:[]};x.gm.secs=(x.gm.secs||[]).concat(s);commit(`Hid ${s.h?'"'+s.h+'"':'a section'} of ${x.title}`,true)},
 leAddSec(el){const d=readLoreDraft();d.secs.push({id:'s'+uid(),h:'',t:'',hid:!!el.dataset.hid&&gm()});render()},
 leDelSec(el){const d=readLoreDraft();d.secs.splice(+el.dataset.k,1);render()},
 leMove(el){const d=readLoreDraft(),k=+el.dataset.k,j=k+(+el.dataset.d);if(j<0||j>=d.secs.length)return;[d.secs[k],d.secs[j]]=[d.secs[j],d.secs[k]];render()},
 async leUpTop(){const d=readLoreDraft();const u=await uploadPicture();if(!u)return;d.img=u;render()},
 async leUpPic(el){const d=readLoreDraft();const s=d.secs[+el.dataset.k];if(!s)return;const u=await uploadPicture();if(!u)return;const d2=readLoreDraft()||d,s2=d2.secs.find(x=>x.id===s.id)||s;(s2.imgs=s2.imgs||[]).push({u,c:''});render()},
 async leLinkPic(el){const d=readLoreDraft();const s=d.secs[+el.dataset.k];if(!s)return;const r=await dialog('Add picture link','<label class="f">Picture link<input id="lePicU" placeholder="https://…" maxlength="2000"></label>',[{label:'Cancel',value:null},{label:'Add',value:'ok'}]);const u=r&&($('lePicU')?$('lePicU').value.trim():'');if(!r)return;if(!okPic(u))return toast('The picture link must start with https://');(s.imgs=s.imgs||[]).push({u,c:''});render()},
 leRmPic(el){const d=readLoreDraft(),s=d.secs[+el.dataset.k];if(s&&s.imgs)s.imgs.splice(+el.dataset.i,1);render()},
 lorePic(el){showPic(el.getAttribute('src'),el.dataset.cap||'')},
 leCancel(){LORE_UI.edit=null;render()},
 async leDel(){const d=LORE_UI.edit,x=d&&loreById(d.id);if(!x||!canEditLore(x))return;if(!await confirmDlg('Delete page','Delete "'+(x.title||'Untitled')+'" for everyone? This cannot be undone.','Delete',true))return;DB.lorePages=lorePages().filter(y=>y!==x);LORE_UI.edit=null;LORE_UI.sel[cat.id]=null;commit('Deleted lore page '+x.title,!x.rev)},
 leSave(){const d=readLoreDraft(),G=gm();if(!d)return;const title=d.title.trim();if(!title)return toast('Give the page a title.');
  if(lorePages().some(y=>y.id!==d.id&&(y.title||'').trim().toLowerCase()===title.toLowerCase()))return toast('Another page already has that title.');
  if(d.img&&!okPic(d.img))return toast('The picture link must start with https://');
  const secs=d.secs.filter(s=>(s.h||'').trim()||(s.t||'').trim()||(s.imgs||[]).length).map((s,k)=>{const o={id:s.id,h:s.h.trim(),t:s.t.replace(/\s+$/,''),o:(k+1)*10,hid:G&&s.hid};const im=(s.imgs||[]).filter(m=>okPic(m.u)).map(m=>m.c&&m.c.trim()?{u:m.u,c:m.c.trim()}:{u:m.u});if(im.length)o.imgs=im;return o});
  let x=loreById(d.id);const isNew=!x;
  if(isNew){if(!(G||can('loreAdd')))return;x={id:d.id,owner:G?'gm':myUid(),rev:!G};DB.lorePages=lorePages().concat(x)}else if(!canEditLore(x))return;
  x.cat=d.cat;x.title=title;if(d.img)x.img=d.img;else delete x.img;x.at=DB.calendar.day;
  x.secs=secs.filter(s=>!s.hid).map(({hid,...s})=>s);
  if(G){const hs=secs.filter(s=>s.hid).map(({hid,...s})=>s),n=(d.notes||'').trim();if(hs.length||n)x.gm={notes:n,secs:hs};else delete x.gm}
  LORE_UI.edit=null;LORE_UI.sel[d.cat]=x.id;commit((isNew?'Added lore page ':'Edited lore page ')+title,G&&!x.rev);if(d.cat!==cat.id)go(loreCat(d.cat).page)}}}

for(const c of LORE_CATS)page(c.page,c.label,lorePageRender(c),{acts:loreActs(c)});

/* #lore/<id> opens that page once the campaign has loaded */
function openLore(id){const x=loreById(id);if(!x||!(gm()||x.rev)){toast('That lore page is not available.');return}const c=loreCat(x.cat);LORE_UI.sel[c.id]=x.id;LORE_UI.edit=null;go(c.page);if(current===c.page)render()}
setInterval(()=>{if(linkLore==null)return;if(typeof online==='function'&&online()&&!(NET.lastSync>0))return;const id=linkLore;linkLore=null;openLore(id)},300);
document.addEventListener('click',e=>{const a=e.target.closest('a.lorelink');if(!a)return;const h=a.getAttribute('href')||'';const m=/^#lore\/(.+)$/.exec(h);if(m){e.preventDefault();openLore(decodeURIComponent(m[1]))}});

/* the starting lore from the GM's documents, added once */
function seedLore(){if(!gm()||DB.locked||NET.noLore||DB.set.loreSeeded||typeof LORE_SEED==='undefined')return;if(lorePages().length){DB.set.loreSeeded=true;persist();return}
 DB.lorePages=clone(LORE_SEED);DB.set.loreSeeded=true;commit(`Added ${DB.lorePages.length} starting lore pages from the campaign documents`,true)}

/* ---- search across every lore page and the setting history ----
   Ranked: a match in the title first, then in the text, then words spelled alike or sharing a root. */
const LORE_STOP=new Set('a an and are as at be by for from has have in is it its of on or that the their this to was were with who what when where how'.split(' '));
const plainLore=t=>String(t||'').replace(/\[\[(\d{4})\|([^\]]+)\]\]/g,'$2').replace(/\[\[(\d{4})\]\]/g,'hex $1').replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g,'$2').replace(/\[\[([^\]]+)\]\]/g,'$1').replace(/\*\*|\*|^##\s+/gm,'').replace(/^\s*[-•]\s+/gm,'');
const foldL=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'');
const wordsOf=s=>foldL(s).split(/[^a-z0-9³]+/).filter(Boolean);
/* a light stemmer: enough that "colonies", "colonized" and "colonization" share "coloni" */
function stemL(w){if(w.length<=4)return w;for(const x of ['izations','ization','isations','isation','ational','ations','ation','ments','ment','nesses','ness','ingly','ings','ing','ities','ity','ively','ive','ized','izes','ize','ised','ises','ise','ies','ied','iers','ier','ers','er','ed','es','al','ly','s']){if(w.endsWith(x)&&w.length-x.length>=3){w=w.slice(0,-x.length);break}}return w.replace(/(.)\1$/,'$1').replace(/[ey]$/,'')}
function editDist(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let p=Array.from({length:b.length+1},(_,j)=>j);for(let i=1;i<=a.length;i++){const c=[i];let lo=i;for(let j=1;j<=b.length;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(c[j]<lo)lo=c[j]}if(lo>max)return max+1;p=c}return p[b.length]}
const near=(q,w)=>{if(q.length<4||w.length<4)return false;const m=q.length>=8?2:1;return editDist(q,w,m)<=m};

function loreDocs(){const G=gm(),out=[];
 for(const x of lorePages()){if(!(G||x.rev))continue;const pub=(x.secs||[]).map(s=>(s.h?s.h+': ':'')+plainLore(s.t)+((s.imgs||[]).map(m=>m.c||'').join(' '))).join('\n\n'),hid=G?[...((x.gm&&x.gm.secs)||[]).map(s=>(s.h?s.h+': ':'')+plainLore(s.t)),plainLore(x.gm&&x.gm.notes)].join('\n\n'):'';
  out.push({kind:'page',id:x.id,title:x.title||'Untitled',tab:loreCat(x.cat).label,text:pub,hidden:hid,pageHidden:!x.rev})}
 const L=typeof loreData==='function'?loreData():null;
 if(L&&Array.isArray(L.events)){for(const e of L.events)if(!e.gm||G)out.push({kind:'tl',id:e.id,title:e.title||'',tab:'Timeline · '+(e.label||e.y0),text:plainLore(e.text),hidden:''});
  for(const e of L.eras||[])out.push({kind:'tl',id:e.id,title:e.title||'',tab:'Timeline · era',text:plainLore(e.text),hidden:''})}
 return out}

function scoreDoc(d,terms,phrase){let score=0,where='',hit=null;const T=foldL(d.title),tw=wordsOf(d.title),body=d.text+'\n\n'+d.hidden,bw=wordsOf(body),bf=foldL(body);
 if(phrase&&T===phrase)score+=1000;else if(phrase&&terms.length>1&&T.includes(phrase))score+=600;
 if(phrase&&terms.length>1&&bf.includes(phrase)){score+=150;hit=hit||phrase}
 for(const q of terms){const qs=stemL(q);let s=0;
  if(tw.includes(q))s=400;else if(tw.some(w=>w.startsWith(q)))s=320;else if(T.includes(q))s=260;
  else if(tw.some(w=>stemL(w)===qs))s=240;else if(tw.some(w=>near(q,w)))s=200;
  if(s){where=where||'title';score+=s;continue}
  const n=bw.filter(w=>w===q).length;
  if(n){score+=100+Math.min(n,8)*6;where=where||'text';hit=hit||q;continue}
  const pre=bw.find(w=>w.startsWith(q)&&q.length>=3);if(pre){score+=80;where=where||'text';hit=hit||pre;continue}
  const root=bw.find(w=>stemL(w)===qs);if(root){score+=55;where=where||'similar';hit=hit||root;continue}
  const nr=bw.find(w=>near(q,w));if(nr){score+=40;where=where||'similar';hit=hit||nr;continue}
  if(terms.length===1)return null}
 if(!score)return null;
 const inHidden=hit&&!foldL(d.text+' '+d.title).includes(hit);
 return {...d,score,where,hit,inHidden}}

function snippetL(d){const src=d.inHidden?d.hidden:d.text;if(!d.hit)return esc(src.replace(/\s+/g,' ').slice(0,110))+(src.length>110?'…':'');
 const f=foldL(src),i=f.search(new RegExp('\\b'+d.hit.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));const at=i<0?0:i;
 const a=Math.max(0,at-50),b=Math.min(src.length,at+d.hit.length+70),cut=src.slice(a,b).replace(/\s+/g,' ');
 const k=foldL(cut).indexOf(d.hit);const hl=k<0?esc(cut):esc(cut.slice(0,k))+'<mark>'+esc(cut.slice(k,k+d.hit.length))+'</mark>'+esc(cut.slice(k+d.hit.length));
 return (a?'…':'')+hl+(b<src.length?'…':'')}

function loreResultsHTML(q){const phrase=foldL(q).trim().replace(/\s+/g,' '),all=wordsOf(q),terms=all.filter(w=>!LORE_STOP.has(w)).length?all.filter(w=>!LORE_STOP.has(w)):all;
 const res=loreDocs().map(d=>scoreDoc(d,terms,phrase)).filter(Boolean).sort((a,b)=>b.score-a.score||(a.kind==='page'?0:1)-(b.kind==='page'?0:1)||a.title.length-b.title.length||a.title.localeCompare(b.title)).slice(0,30);
 const label={title:'Title',text:'In the text',similar:'Similar word'};
 return `<div class="lorehits"><div class="lorehitbar"><span>${res.length?res.length+(res.length===30?'+':'')+' found':'Nothing found'}</span><button class="btn small alt" data-act="loreClear">Clear</button></div>
  ${res.map(r=>`<button type="button" class="lorehit" data-act="loreHit" data-kind="${r.kind}" data-id="${esc(r.id)}"><b>${esc(r.title)}</b><span class="lhmeta">${esc(r.tab)} · ${label[r.where]||''}${r.inHidden?' · <em>hidden part</em>':''}${r.pageHidden?' · <em>hidden page</em>':''}</span>${r.where!=='title'||r.hit?`<span class="lhsnip">${snippetL(r)}</span>`:''}</button>`).join('')}</div>`}

/* ---- pictures ----
   Online, a picture is shrunk in the browser and uploaded to the campaign's public "hub-images"
   storage, so the page keeps an ordinary web link that Roll20 handouts can show too.
   Offline it is kept inside the page instead. */
const okPic=u=>/^https:\/\/[^\s"'<>]+$/.test(u||'')||/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u||'');
function picsHTML(imgs){imgs=(imgs||[]).filter(m=>okPic(m.u));if(!imgs.length)return '';return `<div class="lorepics${imgs.length===1?' one':''}">${imgs.map(m=>`<figure><img src="${esc(m.u)}" alt="${esc(m.c||'')}" loading="lazy" data-act="lorePic" data-cap="${esc(m.c||'')}">${m.c?`<figcaption>${esc(m.c)}</figcaption>`:''}</figure>`).join('')}</div>`}
function showPic(u,cap){if(!okPic(u))return;dialog(cap||'Picture',`<img class="lorebig" src="${esc(u)}" alt="${esc(cap||'')}"><p class="muted small"><a href="${esc(u)}" target="_blank" rel="noopener">Open full size</a></p>`,[{label:'Close',value:null}])}
function pickPictureBlob(){return new Promise(res=>{const f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=()=>{const file=f.files&&f.files[0];if(!file)return res(null);
 const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const m=1600,k=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
  let q=.86;const step=()=>c.toBlob(b=>{if(b&&b.size>650000&&q>.45){q-=.1;step()}else res(b?{blob:b,canvas:c,q}:null)},'image/jpeg',q);step()};
 img.onerror=()=>{URL.revokeObjectURL(url);toast('That file could not be read as a picture.');res(null)};img.src=url};f.click()})}
async function uploadPicture(sub){const p=await pickPictureBlob();if(!p)return null;
 if(!(typeof online==='function'&&online()&&NET.client&&NET.client.storage)){const d=p.canvas.toDataURL('image/jpeg',Math.min(p.q,.8));return d}
 const path=`${CAMPAIGN_ID}/${sub?sub+'/':''}${uid()}${uid()}.jpg`;toast('Uploading picture…');
 try{const {error}=await NET.client.storage.from('hub-images').upload(path,p.blob,{contentType:'image/jpeg',cacheControl:'31536000',upsert:false});if(error)throw error}
 catch(e){const m=String(e&&e.message||e);toast(/bucket|not found/i.test(m)?'Picture storage is not set up yet: run v2/supabase/hub2_images.sql in Supabase once.':sub==='chars'&&/row-level|policy|unauthor/i.test(m)?'Character pictures are not set up yet: the GM runs v2/supabase/hub2_char_images.sql in Supabase once.':/row-level|policy|unauthor/i.test(m)?'You do not have permission to upload pictures.':'The picture could not be uploaded: '+m);return null}
 toast('Picture uploaded.');return NET.client.storage.from('hub-images').getPublicUrl(path).data.publicUrl}
