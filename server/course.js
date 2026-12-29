// Works out flight plans. The sums are the game's own js/flightplan.js; the server adds the aircraft it knows about, so a course keeps clear of them.
const breakup = require('./breakup'), LIMIT = 2000; let load = () => { try { FS.Geo.load(); } catch (e) { } return !!(globalThis.FS && FS.Plan && FS.Plan.make && FS.Geo && FS.Geo.all.length); }, ok = null;
const ready = () => ok ?? (ok = load()), ML = 111320;
exports.ready = () => !!(globalThis.FS && FS.Plan && FS.Plan.make);
const find = id => FS.Geo.byId.get(id);
// everything flying in a room, except the pilot who asks
const traffic = (r, id) => { const L = []; if (!r || !r.env || r.env.map !== 'canada') return L; const add = (E, N, alt, vn, ve) => { const kt = Math.hypot(vn, ve) / .514444; if (kt > 40) L.push({ lat: N / ML, lon: E / ML, alt, kt, brg: (Math.atan2(ve, vn) * 180 / Math.PI + 360) % 360 }); }; for (const q of r.p.values()) if (q.id !== id && q.s && !(q.s[15] & 1)) add(q.s[0], q.s[1], q.s[2], q.s[7], q.s[8]); if (r.sky) for (const h of r.sky.hosts.values()) if (h.tr) for (const p of h.tr.planes) if (p.p && p.v && !p.wow && p.p[2] > 30) add((h.a.lon * ML * Math.cos(h.a.lat * Math.PI / 180) + p.p[0]) / Math.cos(h.a.lat * Math.PI / 180), h.a.lat * ML + p.p[1], p.p[2] + h.a.elev, p.v[1], p.v[0]); return L; };
exports.make = (d, rooms) => { if (!ready()) return null; let r = null; const id = Number.isInteger(d && d.me) ? d.me : 0; if (id && rooms) for (const x of rooms.values()) if (x.p.has(id)) r = x; try { return FS.Plan.make(d, find, traffic(r, id)); } catch (e) { console.log('course: ' + e.message); return null; } };
exports.handle = (q, s, ip, rooms) => breakup.post('/course', q, s, ip, LIMIT, d => exports.make(d, rooms));
