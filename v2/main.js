/* Start-up: connect (or run locally), wire the command bar, open the requested page. */
(async()=>{
 if(canGoOnline())await bootOnline();else bootLocal();
 fd=frontDist(reg,hostileK);
 indexSystems();
 $('charSel').onchange=()=>chooseView($('charSel').value);
 $('dateBtn').onclick=()=>go('overview');$('emblem').innerHTML=icon('compass');
 show(location.hash.slice(1)||'overview');renderNet();renderMusic();
 if(document.fonts)document.fonts.ready.then(()=>{staticDirty=true;req()});
 setTimeout(hideHint,9000);
 await afterBoot();
})();
