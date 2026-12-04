/* Start-up: load the campaign, wire the command bar, open the requested page. */
DB=loadDB();
reg=decodeTerr(DB.territory)||TRACED.slice();
{const notes=upgradeAll(DB,reg);if(notes.length&&DB.audit.length)log('Map updated: '+notes.join('; '));if(notes.length)persist()}
fd=frontDist(reg,hostileK);
indexSystems();
/* GM is an entry in the "playing as" list. A password check will guard it once the site is connected. */
$('charSel').onchange=()=>{const v=$('charSel').value,wasGM=gm();if(v==='gm')DB.role='gm';else{DB.role='player';DB.me=+v}if(wasGM&&!gm()){if(editMode)setEdit(false);if(painting)setPaint(false)}persist();show(current)};
$('dateBtn').onclick=()=>go('overview');
show(location.hash.slice(1)||'overview');
if(document.fonts)document.fonts.ready.then(()=>{staticDirty=true;req()});
setTimeout(hideHint,9000);
