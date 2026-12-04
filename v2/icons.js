/* Line icons, drawn on a 24-unit grid, used by the navigation and the cargo deck. */
const IC={
 ship:'<path d="M2.5 12l5.5-3.2h6.5L21.5 12l-7 3.2H8z"/><path d="M8 8.8L6.5 5.5h3l3 3.3M8 15.2l-1.5 3.3h3l3-3.3"/><path d="M5 10.6v2.8"/>',
 galaxy:'<circle cx="12" cy="12" r="2.6"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-28 12 12)"/><circle cx="19.2" cy="7.8" r="1" fill="currentColor"/>',
 ops:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
 crew:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.4 2.7-6 6-6s6 2.6 6 6"/><circle cx="17.2" cy="9" r="2.5"/><path d="M16.4 14.2c2.7.4 4.6 2.7 4.6 5.6"/>',
 records:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
 overview:'<path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="M12 17l4.2-5.2"/><circle cx="12" cy="17" r="1.3"/><path d="M6.5 13.5l1 .6M12 8.5v1.2M17.5 13.5l-1 .6"/>',
 cargo:'<path d="M12 2.8l8.2 4.6v9.2L12 21.2l-8.2-4.6V7.4z"/><path d="M3.8 7.4l8.2 4.6 8.2-4.6M12 12v9.2M7.9 5.1l8.2 4.6"/>',
 lockers:'<rect x="5" y="10" width="14" height="11" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.2v2.8"/>',
 fuel:'<path d="M12 3c3.6 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.4-6.4 6-11z"/><path d="M9.2 14.5a2.8 2.8 0 0 0 2.8 2.8"/>',
 treasury:'<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8V6"/><path d="M5 12v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-6"/>',
 hull:'<path d="M12 2.8l8 3v6.3c0 4.8-3.4 8.1-8 9.1-4.6-1-8-4.3-8-9.1V5.8z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
 chart:'<path d="M12 2.5l8.3 4.8v9.4L12 21.5l-8.3-4.8V7.3z"/><circle cx="12" cy="12" r="1.8"/><circle cx="8" cy="9" r=".9" fill="currentColor"/><circle cx="16" cy="15.5" r=".9" fill="currentColor"/>',
 systems:'<circle cx="12" cy="12" r="5.5"/><ellipse cx="12" cy="12" rx="10" ry="3" transform="rotate(-20 12 12)"/>',
 travel:'<circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="5.5" r="2"/><path d="M7.5 18.5h7a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6h7"/>',
 trade:'<path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/>',
 missions:'<path d="M5 21V3.5h12l-2.5 4.3L17 12H5"/>',
 salvage:'<path d="M4 20l6-6M14 4l6 6-3 1-4 4-1 3-6-6 3-1 4-4z"/>',
 encounters:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6.4-6.4"/><circle cx="15.5" cy="9" r="1" fill="currentColor"/>',
 studies:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5V5.5M8 7.5h8"/>',
 pay:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 14.5h4"/>',
 notes:'<path d="M5 3h10l4 4v14H5z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
 history:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
 permissions:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2.2 2.2M14.5 8.5l2 2"/>',
 settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.8M12 18.7v2.8M2.5 12h2.8M18.7 12h2.8M5.3 5.3l2 2M16.7 16.7l2 2M5.3 18.7l2-2M16.7 7.3l2-2"/>',
 music:'<path d="M9 18V5.5l11-2.2V16"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
 crate:'<rect x="3.5" y="4.5" width="17" height="15" rx="1"/><path d="M3.5 8.5h17M3.5 15.5h17M7 8.5l10 7M17 8.5l-10 7"/>',
 food:'<ellipse cx="12" cy="5.8" rx="6.8" ry="2.4"/><path d="M5.2 5.8v12.4c0 1.3 3 2.4 6.8 2.4s6.8-1.1 6.8-2.4V5.8"/><path d="M5.2 10.5c0 1.3 3 2.4 6.8 2.4s6.8-1.1 6.8-2.4M5.2 14.8c0 1.3 3 2.4 6.8 2.4s6.8-1.1 6.8-2.4"/>',
 wrench:'<path d="M14.8 3.5a5 5 0 0 0-4.5 6.8L3.5 17.1l3.4 3.4 6.8-6.8a5 5 0 0 0 6.8-4.5l-3 1.4-2.6-.8-.8-2.6z"/>',
 medical:'<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M12 7.5v9M7.5 12h9"/>',
 ore:'<path d="M3.5 15.5l3.2-7.5 6.3-3.2 5.3 4.3 2.2 7.4-6.4 4H7.8z"/><path d="M6.7 8l4.5 5.2 7.1-4.1M11.2 13.2l-1 7.3"/>',
 chip:'<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5"/><rect x="10" y="10" width="4" height="4"/>',
 weapon:'<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
 fuelcan:'<path d="M6 5h8l4 4v11.5H6z"/><path d="M9 5V2.8h4M9.2 12.5h5.6M12 9.7v5.6"/>',
 drive:'<path d="M4 8.5h9l4-3.5h3.5v14H17l-4-3.5H4z"/><path d="M7.5 8.5v7M10.5 8.5v7"/>',
 power:'<path d="M13.2 2.5L5 13.5h6.2l-1.4 8 8.2-11h-6.2z"/>',
 cryo:'<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/><path d="M9.5 3.8L12 6.2l2.5-2.4M9.5 20.2l2.5-2.4 2.5 2.4"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M10.3 3h3.4l.5 2.6 2 .9 2.2-1.5 2.4 2.4-1.5 2.2.9 2 2.6.5v3.4l-2.6.5-.9 2 1.5 2.2-2.4 2.4-2.2-1.5-2 .9-.5 2.6h-3.4l-.5-2.6-2-.9-2.2 1.5-2.4-2.4 1.5-2.2-.9-2L3 13.7v-3.4l2.6-.5.9-2L5 5.6 7.4 3.2l2.2 1.5 2-.9z"/>',
 dock:'<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7"/><path d="M9.5 16.5l2.5-1.8 2.5 1.8"/>',
 sensor:'<path d="M4 20l5-5"/><path d="M8.5 9.5a7 7 0 0 1 6 6"/><path d="M8.5 5.5a11 11 0 0 1 10 10"/><circle cx="9" cy="15" r="1.4" fill="currentColor"/>',
 compass:'<circle cx="12" cy="12" r="9.5"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/><path d="M12 6.5l1.8 3.7 3.7 1.8-3.7 1.8L12 17.5l-1.8-3.7L6.5 12l3.7-1.8z" fill="currentColor" stroke="none"/>'};
const icon=(n,cls='')=>`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${IC[n]||IC.cargo}</svg>`;
const PAGE_ICON={overview:'overview',cargo:'cargo',lockers:'lockers',fuel:'fuel',treasury:'treasury',hull:'hull',chart:'chart',systems:'systems',travel:'travel',trade:'trade',missions:'missions',salvage:'salvage',encounters:'encounters',studies:'studies',pay:'pay',notes:'notes',history:'history',permissions:'permissions','gm-settings':'settings'};
const GROUP_ICON={ship:'ship',galaxy:'galaxy',ops:'ops',crew:'crew',records:'records'};
/* what a cargo entry looks like on the deck, from its name first and its category second */
function itemIcon(it){const n=String(it.name||'').toLowerCase();
 if(it.category==='upgrade'){if(/drive|thrust|engine|maneuver|manoeuvre/.test(n))return 'drive';if(/power|reactor|plant/.test(n))return 'power';if(/cryo|berth|low passage/.test(n))return 'cryo';if(/dock|hangar|shuttle|fighter|bay/.test(n))return 'dock';if(/refin|fuel|scoop/.test(n))return 'fuelcan';if(/sensor|radar|comm/.test(n))return 'sensor';if(/turret|weapon|laser|missile|gun/.test(n))return 'weapon';if(/workshop|fabricat|lab|forge|machine/.test(n))return 'gear';return 'chip'}
 if(/med|pharma|drug|surgical/.test(n))return 'medical';if(/food|ration|meal|provision/.test(n))return 'food';if(/fuel/.test(n))return 'fuelcan';if(/ore|mineral|metal|raw|crystal|gem|alloy/.test(n))return 'ore';
 if(/electr|comput|chip|robot|cyber|nav data|data/.test(n))return 'chip';if(/weapon|ammo|magazine|rifle|munition|arms/.test(n))return 'weapon';if(/repair|spare|part|machine/.test(n))return 'wrench';
 return {food:'food',repair:'wrench'}[it.category]||'crate'}
