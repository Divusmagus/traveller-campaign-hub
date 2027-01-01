/* Vehicle critical hits (Core Rulebook page 134), shared word for word by the hub and the Roll20 sheet's workers.
   A crit list is [{loc, sev, detail}]; detail is a short "key=value;key=value" string holding what was rolled:
   Weapon: weapon name = dm2 | disabled | destroyed · Armour: front / sides / rear = points lost ·
   Power Plant and Drive System: speed = Bands lost or "zero" · Systems: lost = Comms,Sensors,Computer. */
var VCRIT_LOCS = ["Fuel", "Power Plant", "Weapon", "Armour", "Hull", "Cargo", "Occupants", "Drive System", "Systems"];
var VCRIT_TEXT = {
    "Fuel": ["Leak: runs dry in 2D hours", "Leak: runs dry in 1D hours", "Leak: runs dry in 1D minutes", "Leak: runs dry in 1D rounds", "Fuel explodes, Hull Severity +1", "Fuel explodes, Hull Severity +1D"],
    "Power Plant": ["Speed reduced by one Band", "Speed reduced by D3 Bands", "Speed reduced by 1D Bands", "Speed reduced to zero", "Speed reduced to zero, Hull Severity +1", "Speed reduced to zero, Hull Severity +1D"],
    "Weapon": ["Random weapon suffers DM-2 when used", "Random weapon disabled", "Random weapon destroyed", "Random weapon explodes, Hull Severity +1", "Random weapon explodes, Hull Severity +1", "Random weapon explodes, Hull Severity +1"],
    "Armour": ["Armour on the facing hit reduced by 1", "Armour on the facing hit reduced by 1D", "Armour on the facing hit reduced by 1D", "Armour on the facing hit reduced by 2D", "Armour on the facing hit reduced by 2D, Hull Severity +1", "Armour on the facing hit reduced by 2D, Hull Severity +1"],
    "Hull": ["Vehicle suffers 1D damage", "Vehicle suffers 2D damage", "Vehicle suffers 3D damage", "Vehicle suffers 4D damage", "Vehicle suffers 5D damage", "Vehicle suffers 6D damage"],
    "Cargo": ["10% of cargo destroyed", "1D x 10% of cargo destroyed", "2D x 10% of cargo destroyed", "All cargo destroyed", "All cargo destroyed, Hull Severity +1", "All cargo destroyed, Hull Severity +1"],
    "Occupants": ["Random occupant takes 1D damage", "Random occupant takes 2D damage", "D3 occupants take 2D damage", "1D occupants take 2D damage", "1D occupants take 3D damage", "All occupants take 4D damage"],
    "Drive System": ["Control checks DM-1", "Control checks DM-2, Speed reduced by one Band", "Control checks DM-3, Speed reduced by D3 Bands", "Control checks DM-4, Speed reduced by 1D Bands", "Speed reduced to zero", "Speed reduced to zero, Hull Severity +1"],
    "Systems": ["Comms, sensors and computer checks DM-2", "Roll 1D: loses 1-2 Comms, 3-4 Sensors, 5-6 Computer", "Roll 1D: loses 1-2 Comms, 3-4 Sensors, 5-6 Computer", "Roll 1D: loses 1-2 Comms, 3-4 Sensors, 5-6 Computer", "Hull Severity +1", "Hull Severity +1"]
};
function vcLoc2d(n) { return n <= 3 ? "Fuel" : n === 4 ? "Power Plant" : n === 5 ? "Weapon" : n === 6 ? "Armour" : n === 7 ? "Hull" : n === 8 ? "Cargo" : n === 9 ? "Occupants" : n === 10 ? "Drive System" : "Systems"; }
function vcParse(s) { var o = {}; String(s || "").split(";").forEach(function (p) { var i = p.indexOf("="); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }); return o; }
function vcFmt(o) { return Object.keys(o).filter(function (k) { return o[k] !== "" && o[k] != null; }).map(function (k) { return String(k).replace(/[;=]/g, " ") + "=" + String(o[k]).replace(/[;=]/g, " "); }).join(";"); }
function vcSevOf(dmg) { return Math.max(1, Math.min(6, Math.ceil((+dmg || 0) / 10))); }
var VC_WRANK = {dm2: 1, disabled: 2, destroyed: 3};
/* apply one critical hit. ctx: {weapons: [names], facing: "front"|"sides"|"rear", rnd: n => sum of nD6}
   returns {crits, hull (extra Hull damage), notes} and never changes the list it was given */
function vcApply(list, loc, sev, ctx) {
    var crits = (list || []).map(function (c) { return {loc: c.loc, sev: +c.sev || 1, detail: c.detail || ""}; }), notes = [], hull = 0;
    var rnd = ctx.rnd, d3 = function () { return Math.ceil(rnd(1) / 2); };
    function row(l) { var r = crits.filter(function (c) { return c.loc === l; })[0]; if (!r) { r = {loc: l, sev: 0, detail: ""}; crits.push(r); } return r; }
    function hullUp(inc, why) {
        var r = row("Hull");
        if (r.sev >= 6) { var x = rnd(6); hull += x; notes.push(why + ": Hull is already at Severity 6, so 6D extra damage (" + x + ")"); return; }
        r.sev = Math.min(6, r.sev + inc); var dmg = rnd(r.sev); hull += dmg; notes.push(why + ": Hull Severity " + r.sev + ", " + r.sev + "D damage (" + dmg + ")");
    }
    var r = row(loc);
    if (r.sev >= 6) { var x6 = rnd(6); hull += x6; notes.push(loc + " is already at Severity 6: 6D extra damage (" + x6 + ")"); return {crits: crits, hull: hull, notes: notes}; }
    var s = r.sev ? Math.max(sev, r.sev + 1) : sev; s = Math.max(1, Math.min(6, s)); r.sev = s;
    var d = vcParse(r.detail);
    notes.push(loc + " Severity " + s + ": " + VCRIT_TEXT[loc][s - 1]);
    if (loc === "Hull") { var hd = rnd(s); hull += hd; notes.push(s + "D damage (" + hd + ")"); }
    else if (loc === "Weapon") {
        var ok = (ctx.weapons || []).filter(function (w) { return d[w] !== "destroyed"; });
        if (!ok.length) notes.push("No weapon left to hit");
        else { var w = ok[Math.floor(Math.random() * ok.length)], st = s === 1 ? "dm2" : s === 2 ? "disabled" : "destroyed";
            if (!d[w] || VC_WRANK[st] > VC_WRANK[d[w]]) d[w] = st;
            notes.push(w + (d[w] === "dm2" ? " takes DM-2" : d[w] === "disabled" ? " is disabled" : s >= 4 ? " explodes" : " is destroyed")); }
        if (s >= 4) hullUp(1, "Weapon explosion");
    }
    else if (loc === "Armour") { var f = ctx.facing || "front", red = s === 1 ? 1 : s <= 3 ? rnd(1) : rnd(2); d[f] = (+d[f] || 0) + red; notes.push(f.charAt(0).toUpperCase() + f.slice(1) + " armour -" + red); if (s >= 5) hullUp(1, "Armour breach"); }
    else if (loc === "Power Plant" || loc === "Drive System") {
        var b = loc === "Power Plant" ? (s === 1 ? 1 : s === 2 ? d3() : s === 3 ? rnd(1) : "zero") : (s === 1 ? 0 : s === 2 ? 1 : s === 3 ? d3() : s === 4 ? rnd(1) : "zero");
        if (b === "zero" || d.speed === "zero") d.speed = "zero"; else if (b) d.speed = (+d.speed || 0) + b;
        if (b) notes.push(b === "zero" ? "Speed now zero" : "Speed -" + b + " Band" + (b === 1 ? "" : "s"));
        if (loc === "Power Plant" && s === 5) hullUp(1, "Power plant"); if (loc === "Power Plant" && s === 6) hullUp(rnd(1), "Power plant");
        if (loc === "Drive System" && s === 6) hullUp(1, "Drive system");
    }
    else if (loc === "Fuel") { if (s <= 4) { var t = s === 1 ? rnd(2) + " hours" : s === 2 ? rnd(1) + " hours" : s === 3 ? rnd(1) + " minutes" : rnd(1) + " rounds"; notes.push("Runs dry in " + t); } if (s === 5) hullUp(1, "Fuel explosion"); if (s === 6) hullUp(rnd(1), "Fuel explosion"); }
    else if (loc === "Cargo") { var pc = s === 1 ? 10 : s === 2 ? rnd(1) * 10 : s === 3 ? rnd(2) * 10 : 100; notes.push(Math.min(100, pc) + "% of the cargo destroyed (remove it from the inventory)"); if (s >= 5) hullUp(1, "Cargo"); }
    else if (loc === "Occupants") { var n = s <= 2 ? "1 random occupant" : s === 3 ? d3() + " occupants" : s <= 5 ? rnd(1) + " occupants" : "All occupants", dd = s === 1 ? "1D" : s <= 4 ? "2D" : s === 5 ? "3D" : "4D"; notes.push(n + " take " + dd + " damage (roll it for them)"); }
    else if (loc === "Systems") { if (s >= 2 && s <= 4) { var sy = ["Comms", "Comms", "Sensors", "Sensors", "Computer", "Computer"][rnd(1) - 1], L = (d.lost || "").split(",").filter(Boolean); if (L.indexOf(sy) < 0) L.push(sy); d.lost = L.join(","); notes.push(sy + " lost"); } if (s >= 5) hullUp(1, "Systems"); }
    r.detail = vcFmt(d);
    crits = crits.filter(function (c) { return c.sev > 0; });
    return {crits: crits, hull: hull, notes: notes};
}
/* what the crits on a vehicle do while they are on it */
function vcEffects(list) {
    var o = {arm: {front: 0, sides: 0, rear: 0}, weap: {}, driveDM: 0, speed: 0, zero: false, sysDM: 0, lost: [], lines: []};
    (list || []).forEach(function (c) {
        var d = vcParse(c.detail), s = +c.sev || 1;
        if (c.loc === "Armour") ["front", "sides", "rear"].forEach(function (f) { o.arm[f] += +d[f] || 0; });
        if (c.loc === "Weapon") Object.keys(d).forEach(function (w) { o.weap[w] = d[w]; });
        if (c.loc === "Drive System") o.driveDM = -Math.min(4, s);
        if (c.loc === "Power Plant" || c.loc === "Drive System") { if (d.speed === "zero") o.zero = true; else o.speed += +d.speed || 0; }
        if (c.loc === "Systems") { o.sysDM = -2; (d.lost || "").split(",").filter(Boolean).forEach(function (x) { if (o.lost.indexOf(x) < 0) o.lost.push(x); }); }
        if (c.loc === "Fuel" && s <= 4) o.lines.push("Fuel leak (" + VCRIT_TEXT.Fuel[s - 1].replace("Leak: ", "") + ")");
    });
    if (o.zero) o.lines.unshift("Speed zero"); else if (o.speed) o.lines.unshift("Speed -" + o.speed + " Band" + (o.speed === 1 ? "" : "s"));
    if (o.driveDM) o.lines.push("Control checks DM" + o.driveDM);
    if (o.sysDM) o.lines.push("Comms, sensors and computer checks DM-2" + (o.lost.length ? "; lost: " + o.lost.join(", ") : ""));
    Object.keys(o.weap).forEach(function (w) { o.lines.push(w + ": " + (o.weap[w] === "dm2" ? "DM-2" : o.weap[w])); });
    ["front", "sides", "rear"].forEach(function (f) { if (o.arm[f]) o.lines.push(f.charAt(0).toUpperCase() + f.slice(1) + " armour -" + o.arm[f]); });
    return o;
}
function vcRowText(c) { var s = Math.max(1, Math.min(6, +c.sev || 1)), d = vcParse(c.detail), extra = [];
    if (c.loc === "Weapon") Object.keys(d).forEach(function (w) { extra.push(w + ": " + (d[w] === "dm2" ? "DM-2" : d[w])); });
    if (c.loc === "Armour") ["front", "sides", "rear"].forEach(function (f) { if (+d[f]) extra.push(f + " -" + d[f]); });
    if ((c.loc === "Power Plant" || c.loc === "Drive System") && d.speed) extra.push(d.speed === "zero" ? "Speed zero" : "Speed -" + d.speed);
    if (c.loc === "Systems" && d.lost) extra.push("lost " + d.lost.replace(/,/g, ", "));
    return VCRIT_TEXT[c.loc][s - 1] + (extra.length ? " (" + extra.join("; ") + ")" : ""); }
