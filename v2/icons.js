/* Icon library. Built-in line icons are drawn on a 24-unit grid; the GM can edit any of
   them or add new ones in GM Settings (stored in DB.icons), and set which icon an item
   gets from its name (DB.iconRules). An item can also pick its own icon. */
const IC={
 /* navigation */
 book:'<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5c-.8 0-1.5-.7-1.5-1.5z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z"/><path d="M6.5 8h2.5M15 8h2.5"/>',
 species:'<ellipse cx="12" cy="10" rx="6" ry="7"/><path d="M8.8 9.5l2 1.2M15.2 9.5l-2 1.2M10 14.5h4"/><path d="M7.5 4.5L5 2M16.5 4.5L19 2M8 18.5l-1 3M16 18.5l1 3"/>',
 banner:'<path d="M6 21V3"/><path d="M6 4h12l-2.5 4L18 12H6"/>',
 scroll:'<path d="M7 4h11a2 2 0 0 1 0 4h-1v10a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h1z"/><path d="M7 8V4.5M10 9h4M10 12.5h4"/>',
 ship:'<path d="M2.5 12l5.5-3.2h6.5L21.5 12l-7 3.2H8z"/><path d="M8 8.8L6.5 5.5h3l3 3.3M8 15.2l-1.5 3.3h3l3-3.3"/><path d="M5 10.6v2.8"/>',
 galaxy:'<circle cx="12" cy="12" r="2.6"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-28 12 12)"/><circle cx="19.2" cy="7.8" r="1" fill="currentColor"/>',
 ops:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
 crew:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.4 2.7-6 6-6s6 2.6 6 6"/><circle cx="17.2" cy="9" r="2.5"/><path d="M16.4 14.2c2.7.4 4.6 2.7 4.6 5.6"/>',
 records:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
 overview:'<path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="M12 17l4.2-5.2"/><circle cx="12" cy="17" r="1.3"/><path d="M6.5 13.5l1 .6M12 8.5v1.2M17.5 13.5l-1 .6"/>',
 lockers:'<rect x="5" y="10" width="14" height="11" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.2v2.8"/>',
 fuel:'<path d="M12 3c3.6 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.4-6.4 6-11z"/><path d="M9.2 14.5a2.8 2.8 0 0 0 2.8 2.8"/>',
 treasury:'<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8V6"/><path d="M5 12v6c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-6"/>',
 hull:'<path d="M12 2.8l8 3v6.3c0 4.8-3.4 8.1-8 9.1-4.6-1-8-4.3-8-9.1V5.8z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
 chart:'<path d="M12 2.5l8.3 4.8v9.4L12 21.5l-8.3-4.8V7.3z"/><circle cx="12" cy="12" r="1.8"/><circle cx="8" cy="9" r=".9" fill="currentColor"/><circle cx="16" cy="15.5" r=".9" fill="currentColor"/>',
 systems:'<circle cx="12" cy="12" r="5.5"/><ellipse cx="12" cy="12" rx="10" ry="3" transform="rotate(-20 12 12)"/>',
 travel:'<circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="5.5" r="2"/><path d="M7.5 18.5h7a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6h7"/>',
 trade:'<path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/>',
 missions:'<path d="M5 21V3.5h12l-2.5 4.3L17 12H5"/>',
 salvage:'<path d="M6 3h4v8a2 2 0 0 0 4 0V3h4v8a6 6 0 0 1-12 0z"/><path d="M6 7h4M14 7h4"/>',
 encounters:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6.4-6.4"/><circle cx="15.5" cy="9" r="1" fill="currentColor"/>',
 studies:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5V5.5M8 7.5h8"/>',
 pay:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 14.5h4"/>',
 notes:'<path d="M5 3h10l4 4v14H5z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
 history:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
 permissions:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2.2 2.2M14.5 8.5l2 2"/>',
 settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.8M12 18.7v2.8M2.5 12h2.8M18.7 12h2.8M5.3 5.3l2 2M16.7 16.7l2 2M5.3 18.7l2-2M16.7 7.3l2-2"/>',
 music:'<path d="M9 18V5.5l11-2.2V16"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
 edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
 move:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
 rotate:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
 compass:'<circle cx="12" cy="12" r="9.5"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/><path d="M12 6.5l1.8 3.7 3.7 1.8-3.7 1.8L12 17.5l-1.8-3.7L6.5 12l3.7-1.8z" fill="currentColor" stroke="none"/>',
 /* cargo */
 box:'<path d="M12 2.8l8.2 4.6v9.2L12 21.2l-8.2-4.6V7.4z"/><path d="M3.8 7.4l8.2 4.6 8.2-4.6M12 12v9.2M7.9 5.1l8.2 4.6"/>',
 crate:'<rect x="3.5" y="4.5" width="17" height="15" rx="1"/><path d="M3.5 8.5h17M3.5 15.5h17M6.5 8.5l11 7"/>',
 barrel:'<path d="M7 3h10c1.6 3.5 1.6 14.5 0 18H7C5.4 17.5 5.4 6.5 7 3z"/><path d="M5.9 8h12.2M5.9 16h12.2"/>',
 canister:'<rect x="6.5" y="6" width="11" height="15" rx="3"/><path d="M10 6V3.5h4V6M9.5 11.5h5"/>',
 fuelcan:'<path d="M6 5h8l4 4v11.5H6z"/><path d="M9 5V2.8h4M9.2 12.5h5.6M12 9.7v5.6"/>',
 food:'<ellipse cx="12" cy="5.8" rx="6.8" ry="2.4"/><path d="M5.2 5.8v12.4c0 1.3 3 2.4 6.8 2.4s6.8-1.1 6.8-2.4V5.8"/><path d="M5.2 10.5c0 1.3 3 2.4 6.8 2.4s6.8-1.1 6.8-2.4"/>',
 ration:'<rect x="4" y="6" width="16" height="14" rx="1.5"/><path d="M4 10.5h16M9 6V3.5h6V6M8 14.5h4M8 17h7"/>',
 water:'<path d="M12 3c3.6 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.4-6.4 6-11z"/><path d="M8.6 14.6c1.1-.9 2.3-.9 3.4 0s2.3.9 3.4 0"/>',
 plant:'<path d="M12 21v-9"/><path d="M12 12c0-4.2 3-7.2 8-7.2 0 4.2-3 7.2-8 7.2zM12 15.5c0-3.2-2.6-5.7-7.2-5.7 0 3.2 2.6 5.7 7.2 5.7z"/>',
 bottle:'<path d="M10 2.8h4V7l2.2 3.2V21H7.8V10.2L10 7z"/><path d="M7.8 13.5h8.4"/>',
 ore:'<path d="M2.5 20L4.5 12.5 10 8.5l5 2 1 9.5z"/><path d="M4.5 12.5l5 1.5.5-5.5M9.5 14l1.5 6"/><path d="M15.6 20l1-6.5 3.4-1.5 2 4.5-.5 3.5z"/><path d="M16.6 13.5l2.4 2.5 1-4M19 16l-.5 4"/>',
 ingot:'<path d="M2.5 18.5L6 12.5h12l3.5 6z"/><path d="M6 12.5L8.3 8h9.4L18 12.5M17.7 8l3.8 10.5"/>',
 gem:'<path d="M6.5 4h11l4 5.2L12 21 2.5 9.2z"/><path d="M2.5 9.2h19M9.5 4L7.6 9.2 12 21l4.4-11.8L14.5 4"/>',
 chip:'<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5"/><rect x="10" y="10" width="4" height="4"/>',
 computer:'<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8.5 20h7M12 16v4M6.5 8h6"/>',
 disk:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M12 5.5a6.5 6.5 0 0 1 6.5 6.5"/>',
 robot:'<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 8V4.8M9.5 16h5M3 12v3.5M21 12v3.5"/><circle cx="12" cy="3.8" r="1"/><circle cx="9.2" cy="12.4" r="1.3"/><circle cx="14.8" cy="12.4" r="1.3"/>',
 battery:'<rect x="3" y="7" width="16" height="10" rx="1.5"/><path d="M21 10.5v3M7 10v4M10.5 10v4M14 10v4"/>',
 medical:'<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M12 7.5v9M7.5 12h9"/>',
 pill:'<g transform="rotate(-40 12 12)"><rect x="2.5" y="8.5" width="19" height="7" rx="3.5"/><path d="M12 8.5v7"/></g>',
 flask:'<path d="M9 3h6M10 3v6.2L4.6 18.6A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.4-2.4L14 9.2V3"/><path d="M7.2 15h9.6"/>',
 hazard:'<path d="M12 3.2l9.5 17.3h-19z"/><path d="M12 9.8v5M12 17.7v.1"/>',
 gun:'<path d="M2.5 8.5h17.5v4H12l-1.2 2.2H8.6L7.3 20H3.8l1.5-7.5H2.5z"/><path d="M20 9.5h1.5"/>',
 dice:'<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="8.3" cy="8.3" r="1.1"/><circle cx="15.7" cy="8.3" r="1.1"/><circle cx="12" cy="12" r="1.1"/><circle cx="8.3" cy="15.7" r="1.1"/><circle cx="15.7" cy="15.7" r="1.1"/>',ammo:'<path d="M5.5 10c0-3.2 1.1-5.4 2.2-6.5 1.1 1.1 2.2 3.3 2.2 6.5v10.5H5.5zM14.1 10c0-3.2 1.1-5.4 2.2-6.5 1.1 1.1 2.2 3.3 2.2 6.5v10.5h-4.4z"/><path d="M5.5 13h4.4M14.1 13h4.4"/>',
 missile:'<path d="M18.5 3.5c1.2 3.2.3 6.5-2.3 9.1l-6.3 6.3-4.8-4.8 6.3-6.3c2.6-2.6 5.9-3.5 9.1-2.3z"/><path d="M5.1 14.1L2.5 15l1.2-3.2 3-.6M9.9 18.9L9 21.5l3.2-1.2.6-3M7 17l-3.5 3.5"/>',
 target:'<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
 armor:'<path d="M12 2.8l8 3v6.3c0 4.8-3.4 8.1-8 9.1-4.6-1-8-4.3-8-9.1V5.8z"/><path d="M12 6v12"/>',
 helmet:'<circle cx="12" cy="11" r="8"/><path d="M7 11.5a5 4 0 0 1 10 0V13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/><path d="M6.6 16.8L5 21h14l-1.6-4.2"/>',
 vehicle:'<path d="M3 15.2l2-5.2h14l2 5.2v3H3z"/><path d="M7 10l1.5-4h7L17 10M6 18.2v1.8M18 18.2v1.8"/><circle cx="7.5" cy="15.2" r="1"/><circle cx="16.5" cy="15.2" r="1"/>',
 drone:'<circle cx="5.5" cy="5.5" r="2.5"/><circle cx="18.5" cy="5.5" r="2.5"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M7.3 7.3L9 9M16.7 7.3L15 9M7.3 16.7L9 15M16.7 16.7L15 15"/>',
 textile:'<ellipse cx="7" cy="12" rx="3" ry="7"/><path d="M7 5h12v14H7"/><circle cx="7" cy="12" r="1"/>',
 relic:'<path d="M9 21l1.5-15.5L12 3l1.5 2.5L15 21z"/><path d="M5.5 21h13M11.2 10h1.6M11 14.5h2"/>',
 star:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6-4.5-4.1 6-.7z"/>',
 wrench:'<path d="M14.8 3.5a5 5 0 0 0-4.5 6.8L3.5 17.1l3.4 3.4 6.8-6.8a5 5 0 0 0 6.8-4.5l-3 1.4-2.6-.8-.8-2.6z"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M10.3 3h3.4l.5 2.6 2 .9 2.2-1.5 2.4 2.4-1.5 2.2.9 2 2.6.5v3.4l-2.6.5-.9 2 1.5 2.2-2.4 2.4-2.2-1.5-2 .9-.5 2.6h-3.4l-.5-2.6-2-.9-2.2 1.5-2.4-2.4 1.5-2.2-.9-2L3 13.7v-3.4l2.6-.5.9-2L5 5.6 7.4 3.2l2.2 1.5 2-.9z"/>',
 unknown:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 16.8v.1"/>',
 /* ship components */
 drive:'<path d="M4 8.5h9l4-3.5h3.5v14H17l-4-3.5H4z"/><path d="M7.5 8.5v7M10.5 8.5v7"/>',
 power:'<path d="M13.2 2.5L5 13.5h6.2l-1.4 8 8.2-11h-6.2z"/>',
 cryo:'<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/><path d="M9.5 3.8L12 6.2l2.5-2.4M9.5 20.2l2.5-2.4 2.5 2.4"/>',
 dock:'<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7"/><path d="M9.5 16.5l2.5-1.8 2.5 1.8"/>',
 sensor:'<path d="M4 20l5-5"/><path d="M8.5 9.5a7 7 0 0 1 6 6"/><path d="M8.5 5.5a11 11 0 0 1 10 10"/><circle cx="9" cy="15" r="1.4" fill="currentColor"/>',
 hourglass:'<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/><path d="M9.5 18.5h5"/>',
 intel:'<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4"/><circle cx="11" cy="13" r="2.6"/><path d="M13 15l2.5 2.5"/>',
 contact:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.4"/><path d="M5.5 16.5c.6-1.8 1.9-2.7 3.5-2.7s2.9.9 3.5 2.7M14.5 10h4M14.5 13.5h3"/>',
 shuffle:'<path d="M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.8 0 3-1.3 4.1-3M21 7h-3.5c-1.8 0-3 1.3-4.1 3"/><path d="M18 4l3 3-3 3M18 14l3 3-3 3"/>',
 repeat:'<path d="M4 11V9a3 3 0 0 1 3-3h13M20 13v2a3 3 0 0 1-3 3H4"/><path d="M17 3l3 3-3 3M7 21l-3-3 3-3"/>',
 fighter:'<path d="M12 2.5l2 8 7.5 6.3-7.5-1.6L12 21.5l-2-6.3-7.5 1.6L10 10.5z"/>',
 corvette:'<path d="M2.5 12l4.5-4h9l5.5 4-5.5 4H7z"/><path d="M7.5 8v8M12 8v8"/>',
 cruiser:'<path d="M1.5 12l3.5-3h12.5l5 3-5 3H5z"/><path d="M8 9V6h5v3M8 15v3h5v-3M17 10.5v3"/>',
 carrier:'<path d="M2 8.5h16l4 3.5-4 3.5H2z"/><path d="M5 12h9M6 8.5V5.5M6 15.5v3"/>',
 freighter:'<rect x="2.5" y="8" width="13.5" height="8" rx="1"/><path d="M16 9.5l4.5 1.5v2L16 14.5M6 8v8M9.5 8v8M13 8v8"/>',
 beast:'<path d="M4 14c0-3 2.5-5 5-5h5l3-3 2 1-1 3c1.5 1 2 2.5 2 4v3h-2l-1-2h-3l-1 3H9l-1-3H6l-1 3H3z"/><circle cx="18" cy="8.5" r=".6"/>',
 bunk:'<path d="M3 20V5M21 20V5M3 9.5h18M3 16h18"/><rect x="5" y="6.5" width="4" height="3" rx="1"/><rect x="5" y="13" width="4" height="3" rx="1"/>'};
/* names shown in the icon picker; navigation-only icons are left out */
const ICON_NAMES={box:'Box',crate:'Crate',barrel:'Barrel',canister:'Gas canister',fuelcan:'Fuel can',food:'Food tin',ration:'Ration pack',water:'Water',plant:'Plants and crops',bottle:'Bottle',ore:'Ore',ingot:'Metal ingot',gem:'Gem',chip:'Chip',computer:'Computer',disk:'Data disk',robot:'Robot',battery:'Battery',medical:'Medical',pill:'Pills',flask:'Chemicals',hazard:'Hazard',gun:'Gun',ammo:'Ammunition',missile:'Missile',target:'Weapon mount',armor:'Armour',helmet:'Vacc suit',vehicle:'Vehicle',drone:'Drone',textile:'Textiles',relic:'Relic',star:'Valuable',wrench:'Spare parts',gear:'Machinery',unknown:'Unknown',drive:'Drive',power:'Power plant',cryo:'Cryopods',dock:'Docking bay',sensor:'Sensors',bunk:'Quarters',treasury:'Credits',fuel:'Fuel',salvage:'Salvage'};
const PAGE_ICON={vehicles:'vehicle',shiprolls:'dice',shops:'treasury',builder:'crew',sheets:'notes',compendium:'book',stores:'lockers',intelligence:'intel','lore-races':'species','lore-events':'banner','lore-tech':'chip','lore-handouts':'scroll',sysview:'sensor',loadout:'corvette',timeline:'hourglass',intel:'intel',contacts:'contact',overview:'overview',cargo:'box',lockers:'lockers',fuel:'fuel',treasury:'treasury',hull:'hull',chart:'chart',systems:'systems',travel:'travel',trade:'trade',missions:'missions',salvage:'salvage',encounters:'encounters',shipyard:'wrench',studies:'studies',crewstats:'crew',roll20:'chip',pay:'pay',notes:'notes',history:'history',permissions:'permissions','gm-settings':'settings'};
const GROUP_ICON={ship:'ship',galaxy:'galaxy',ops:'ops',crew:'crew',chron:'book',records:'records'};
const LINE_ATTR='fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
const customIcon=n=>typeof DB!=='undefined'&&DB&&Array.isArray(DB.icons)?DB.icons.find(x=>x.id===n):null;
function icon(n,cls=''){const c=customIcon(n);
 if(c)return `<svg class="ic ${cls}" viewBox="${esc(c.vb||'0 0 24 24')}" aria-hidden="true" focusable="false" ${c.fill?'fill="currentColor" stroke="none"':LINE_ATTR}>${c.body}</svg>`;
 return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" ${LINE_ATTR}>${IC[n]||IC.box}</svg>`}
/* every icon an item may use: the built-in item icons, then the GM's own */
function iconChoices(){const out=Object.keys(ICON_NAMES).map(id=>({id,name:(customIcon(id)||{}).name||ICON_NAMES[id],custom:false,edited:!!customIcon(id)}));
 for(const c of (typeof DB!=='undefined'&&DB&&DB.icons)||[])if(!ICON_NAMES[c.id])out.push({id:c.id,name:c.name,custom:true});return out}
const iconExists=n=>!!(ICON_NAMES[n]||IC[n]||customIcon(n));
/* default icons by name: the first rule whose word appears in the item's name wins */
const DEFAULT_ICON_RULES=[
 ['drive|thrust|engine|manoeuvre|maneuver','component','drive'],['power|reactor|plant','component','power'],['cryo|berth|low passage','component','cryo'],['dock|hangar|shuttle|fighter|bay','component','dock'],
 ['refin|scoop|fuel','component','fuelcan'],['sensor|radar|comm','component','sensor'],['turret|weapon|laser|missile|gun','component','target'],['stateroom|quarters|bunk|cabin','component','bunk'],['comput','component','computer'],['workshop|fabricat|lab|forge|machine','component','gear'],
 ['med|pharma|drug|surgical|first aid','cargo','medical'],['pill|tablet','cargo','pill'],['ration|meal|provision','cargo','ration'],['food','cargo','food'],['water','cargo','water'],['fuel|hydrogen','cargo','fuelcan'],['gas','cargo','canister'],
 ['ore|mineral|raw material|rock','cargo','ore'],['metal|alloy|ingot|steel','cargo','ingot'],['crystal|gem|jewel','cargo','gem'],['luxur|valuable|precious','cargo','star'],['wine|liquor|spirit|alcohol|whisky','cargo','bottle'],
 ['agri|crop|seed|plant|grain','cargo','plant'],['textile|cloth|fabric','cargo','textile'],['robot|cyber','cargo','robot'],['comput','cargo','computer'],['nav data|data|record','cargo','disk'],['electron|chip|circuit','cargo','chip'],['battery|power cell','cargo','battery'],
 ['ammo|magazine|munition|round','cargo','ammo'],['missile|torpedo','cargo','missile'],['weapon|rifle|gun|pistol|arms','cargo','gun'],['armour|armor','cargo','armor'],['vacc|suit','cargo','helmet'],['vehicle|grav|car|bike','cargo','vehicle'],['drone','cargo','drone'],
 ['biochem|chemical|petrochem','cargo','flask'],['radio|nuclear|hazard|toxic','cargo','hazard'],['artifact|artefact|relic|alien','cargo','relic'],['spare|repair|part','cargo','wrench'],['machine|tool','cargo','gear'],['barrel|drum','cargo','barrel']
].map(([words,scope,icon])=>({words,scope,icon}));
const CAT_ICON={food:'food',repair:'wrench',upgrade:'chip',loot:'crate',other:'box'};
function autoIcon(it){const n=String(it.name||'').toLowerCase(),comp=it.category==='upgrade',rules=(typeof DB!=='undefined'&&DB&&Array.isArray(DB.iconRules))?DB.iconRules:DEFAULT_ICON_RULES;
 for(const r of rules){if(r.scope==='component'&&!comp||r.scope==='cargo'&&comp)continue;const words=String(r.words||'').toLowerCase().split('|').map(w=>w.trim()).filter(Boolean);if(words.some(w=>n.includes(w))&&iconExists(r.icon))return r.icon}
 return CAT_ICON[it.category]||'box'}
const itemIcon=it=>it.icon&&iconExists(it.icon)?it.icon:autoIcon(it);
/* a pasted SVG is cut down to shapes only: no scripts, links, styles, images or colours */
const SVG_TAGS=new Set(['g','path','circle','ellipse','rect','line','polyline','polygon']);
const SVG_ATTRS=new Set(['d','cx','cy','r','rx','ry','x','y','width','height','x1','y1','x2','y2','points','transform','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','opacity','fill-rule','clip-rule','fill-opacity','stroke-opacity']);
function parseIconSVG(text){text=String(text||'').trim();if(!text)throw new Error('Paste an SVG first.');if(text.length>60000)throw new Error('That SVG is too large. Use a simpler icon.');
 if(!/<svg[\s>]/i.test(text))text=`<svg viewBox="0 0 24 24" ${LINE_ATTR}>${text}</svg>`;
 const doc=new DOMParser().parseFromString(text,'image/svg+xml'),root=doc.documentElement;if(!root||root.nodeName.toLowerCase()!=='svg'||doc.querySelector('parsererror'))throw new Error('That is not valid SVG markup.');
 let vb=root.getAttribute('viewBox');if(!vb||!/^[-\d.\s,]+$/.test(vb)){const w=parseFloat(root.getAttribute('width'))||24,h=parseFloat(root.getAttribute('height'))||24;vb=`0 0 ${w} ${h}`}
 const strokeOf=el=>{const s=el.getAttribute&&el.getAttribute('stroke');return s&&s!=='none'};
 let line=strokeOf(root)||[...root.querySelectorAll('*')].some(strokeOf);
 const clean=el=>{let out='';for(const ch of el.children){const tag=ch.nodeName.toLowerCase();if(!SVG_TAGS.has(tag))continue;
   if(tag==='path'&&/^M0[ ,]?0h(\d+)v\1H0(V0)?z$/i.test((ch.getAttribute('d')||'').replace(/\s+/g,' ').replace(/ ?([a-z]) ?/gi,'$1').trim()))continue;
   let a='';for(const at of ch.attributes){const k=at.name.toLowerCase();let v=at.value;if(!SVG_ATTRS.has(k))continue;
    if(k==='fill'||k==='stroke')v=v==='none'?'none':'currentColor';else if(k==='transform'&&!/^[\w\s.,()+-]+$/.test(v))continue;else if(!/^[\w\s.,#%+-]*$/.test(v))continue;
    a+=` ${k}="${v.replace(/"/g,'')}"`}
   out+=`<${tag}${a}>${clean(ch)}</${tag}>`}return out};
 const body=clean(root);if(!body)throw new Error('No shapes were found in that SVG.');
 return {vb:vb.trim().replace(/,/g,' '),body,fill:!line}}
const iconSource=n=>{const c=customIcon(n);if(c)return `<svg viewBox="${c.vb}" ${c.fill?'fill="currentColor"':LINE_ATTR}>${c.body}</svg>`;return `<svg viewBox="0 0 24 24" ${LINE_ATTR}>${IC[n]||''}</svg>`};
