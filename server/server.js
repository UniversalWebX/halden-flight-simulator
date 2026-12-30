// Halden multiplayer relay: it checks each update and passes it to the other pilots in the same room. Nothing is stored here except accounts, in accounts.js.
const http = require('http'), ws = require('./ws'), skies = require('./skies'), speech = require('./speech'), breakup = require('./breakup'), course = require('./course'), accounts = require('./accounts'), live = require('./live');
const PORT = +process.env.PORT || 8173, TICK = 100, ROOM_MAX = 16, CONN_MAX = +process.env.CONN_MAX || 160, IP_MAX = 10, WX = ['clear', 'few', 'sct', 'bkn', 'ovc', 'ifr', 'rain', 'storm', 'snow', 'fog', 'live'], PLANES = ['c172', 'cub', 'sr22', 'extra', 'cj1', 'b738', 'b744', 'a320', 'a388', 'dhc2', 'dhc6', 'c172f']; try { require('./sim/math.js'); require('./sim/planes.js'); require('./sim/trims.js'); require('./sim/types.js'); PLANES.push(...Object.keys(globalThis.FS.TYPES)); } catch (e) { console.log('types: ' + e.message); }
const rooms = new Map(), ips = new Map(); let nextId = 1, conns = 0;
const num = (v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const cleanName = s => (typeof s === 'string' ? s : '').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim() || 'Pilot';
const cleanRoom = s => (typeof s === 'string' ? s : '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
const cleanEnv = e => { e = e && typeof e === 'object' ? e : {}; return { wx: WX.includes(e.wx) ? e.wx : 'few', hour: num(e.hour, 0, 24, 10), wd: num(e.wd, 0, 360, 110), wk: num(e.wk, 0, 35, 6), tb: num(e.tb, 0, 1, .2), map: e.map === 'canada' ? 'canada' : 'halden', live: e.live ? 1 : 0 }; };
const cleanAir = a => typeof a === 'string' && /^[a-z0-9]{2,8}$/i.test(a) ? a : '';
// state: east, north (in Canada: longitude and latitude * 111320), height, quaternion x4, velocity n/e/d, aileron, elevator, rudder, flap degrees, rpm, flags
const LIM = [[-9e4, 9e4], [-9e4, 9e4], [-500, 3e4], [-1, 1], [-1, 1], [-1, 1], [-1, 1], [-1200, 1200], [-1200, 1200], [-1200, 1200], [-1, 1], [-1, 1], [-1, 1], [0, 60], [0, 4000], [0, 4095], [-4000, 4000], [-4000, 4000], [0, 360], [0, 9999]], DP = [2, 2, 2, 4, 4, 4, 4, 1, 1, 1, 2, 2, 2, 0, 0, 0, 2, 2, 0, 0].map(p => 10 ** p);
const WIDE = [[-2.004e7, 2.004e7], [-1.002e7, 1.002e7]];
const cleanState = (d, wide) => { if (!Array.isArray(d) || d.length !== LIM.length && d.length !== 16) return null; if (d.length === 16) d = [...d, 0, 0, 0, 0]; const o = new Array(d.length); for (let i = 0; i < d.length; i++) { if (typeof d[i] !== 'number' || !Number.isFinite(d[i])) return null; const L = wide && i < 2 ? WIDE[i] : LIM[i]; o[i] = Math.round(Math.min(L[1], Math.max(L[0], d[i])) * DP[i]) / DP[i]; } return o; };

// private rooms by code; public pilots fill numbered rooms, one set per map. Older copies of the game only know the made-up map
function findRoom(code, map, v) {
  if (code) { let k = 'P:' + code; const r = rooms.get(k); if (r && v < 2 && r.env && r.env.map === 'canada') k = 'P1:' + code; return rooms.get(k) || make(k, code); }
  for (let i = 1; ; i++) { const k = 'O:' + (map === 'canada' ? 'c' : '') + i, r = rooms.get(k); if (!r) return make(k, i === 1 ? 'Public' : 'Public ' + i); if (r.p.size < ROOM_MAX) return r; }
}
const make = (key, label) => { const r = { key, label, talk: new Map(), p: new Map(), env: null, born: 0 }; rooms.set(key, r); return r; };
const tell = (r, o, not) => { const f = JSON.stringify(o); for (const q of r.p.values()) if (q !== not) q.w.send(f); };
const pub = q => ({ id: q.id, s: q.slot, n: q.n, c: q.c, p: q.p, v: q.vo ? 1 : 0, ...(q.a ? { a: q.a } : {}) });

// The shared sky. One aircraft per cockpit: a copilot's radio and position count for the plane's owner
const craft = q => q.crew ? q.crew.h : q, sky = r => { if (!r.sky && r.env && !r.skyOff) { r.sky = skies.make({ map: r.env.map, env: () => r.env, send: (o, ids) => { const f = JSON.stringify(o); for (const id of ids) { const q = r.p.get(id); if (!q) continue; if (q.sk) q.w.send(f); if (q.crew && q.crew.h === q && q.crew.g.sk) q.crew.g.w.send(f); } } }); if (!r.sky) r.skyOff = true; } return r.sky; };
function skyIn(q, m, now) { // t: g request to a controller, d data about this pilot
  const s = sky(q.room), me = craft(q); if (!s || !q.sk) return; if (m.t === 'd') { if (now - (q.dAt || 0) < 400) return; q.dAt = now; me.inf = { sa: m.sa, dest: m.dest === null || typeof m.dest === 'string' ? m.dest : undefined, at: m.at, el: m.el }; return; }
  if (typeof m.i !== 'string' || m.i.length > 12) return; s.ask(me.id, m.i, { apt: typeof m.a === 'string' ? m.a.slice(0, 8) : undefined, end: typeof m.e === 'string' ? m.e.slice(0, 4) : undefined, dir: m.d, text: typeof m.x === 'string' ? m.x.normalize('NFKC').replace(/[^\p{L}\p{N} .,'\-]/gu, ' ').slice(0, 120) : undefined });
}

// Voice: relayed live, never stored. Only pilots who switched voice on receive it, and at most four can talk at once.
// Crashes. A pilot reports how their aircraft hit something; the server works out the breakup and everyone in the room sees the same one.
// d: what crash.js needs. E, N, h: where (as in a position). i: an AI aircraft that was struck, as airport:number. b: airline
function crash(q, m, now) {
  if (q.crew && q.crew.f !== q) return; if (!q.s || !breakup.allow('c' + q.id)) return; const ok = [m.E, m.N, m.h].every(x => typeof x === 'number' && Number.isFinite(x)); if (!ok || Math.hypot(m.E - q.s[0], m.N - q.s[1]) > 3000 || Math.abs(m.h - q.s[2]) > 25000) return; let id = 'p' + craft(q).id;
  if (m.i !== undefined) { const s = q.room.sky, x = typeof m.i === 'string' && /^([A-Z0-9]{2,8}):(\d{1,7})$/i.exec(m.i); if (!x || !s || !s.strike(craft(q).id, x[1], +x[2])) return; id = 'a' + m.i; }
  const r = breakup.busy() ? null : breakup.solve(m.d), o = { t: 'bk', i: id, E: m.E, N: m.N, h: m.h, b: cleanAir(m.b), at: now }; if (!r) return q.w.send({ t: 'bk', i: id, no: 1 }); tell(q.room, { ...o, r });
}
// Aircraft flown by people touching each other. Both must have collisions on, and must have been apart since they appeared
const SOLID = 512;
function contacts(r, now) {
  const L = []; for (const q of r.p.values()) { if (!q.s || now - q.at > 700 || !(q.s[15] & SOLID) || q.s[15] & 10 || q.crew && q.crew.f !== q) { q.apart = null; continue; } const s = q.s, k = r.env.map === 'canada' ? Math.cos(s[1] / 111320 * Math.PI / 180) : 1, dt = (now - q.at) / 1000; if (!q.apart || q.lp && Math.hypot((s[0] - q.lp[0]) * k, s[1] - q.lp[1], s[2] - q.lp[2]) > 60 + 60 * (now - q.lt) / 100) q.apart = new Set(); q.lp = s; q.lt = now; const v = [s[8], -s[9], -s[7]], a = s[3], b = s[4], c = s[5], d = s[6]; L.push({ q, k, type: craft(q).p, E: s[0], N: s[1], h: s[2], v, o: v.map(x => x * dt), q4: [a, c, -d, -b] }); }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i], B = L[j], p = [(B.E - A.E) * A.k, B.h - A.h, A.N - B.N].map((x, n) => x + B.o[n] - A.o[n]), d = Math.hypot(...p); if (d > 400) { A.q.apart.add(B.q.id); B.q.apart.add(A.q.id); continue; } const c = breakup.touch({ type: A.type, p: [0, 0, 0], v: A.v, q: A.q4 }, { type: B.type, p, v: B.v, q: B.q4 }, TICK / 1000);
    if (!c) { A.q.apart.add(B.q.id); B.q.apart.add(A.q.id); continue; } if (c.speed < (A.v[1] ** 2 + B.v[1] ** 2 < 1 ? 6 : 2.5) || !A.q.apart.has(B.q.id) || !B.q.apart.has(A.q.id)) continue; const rnd = v => v.map(x => Math.round(x * 100) / 100); for (const [X, Y, at] of [[A, B, c.p.map((x, n) => x - A.v[n] * c.t)], [B, A, c.p.map((x, n) => x - p[n] - B.v[n] * c.t)]]) { const w = breakup.weigh(Y.type), o = { t: 'hit', i: craft(Y.q).id, p: rnd(at), v: rnd(Y.v), m: Math.round(w.M), k: w.physvalue }; X.q.w.send(o); X.q.apart = null; } }
}

const B64 = /^[A-Za-z0-9+/]{1,400}={0,2}$/, TALKERS = 4;
// Open voice carries from aircraft to aircraft, about ten nautical miles. A pilot tuned on COM 2 hears from anywhere
const CARRY = 18520, near = (a, b) => { if (!a.s || !b.s) return a.room.key[0] === 'P'; const k = a.room.env.map === 'canada' ? Math.cos(a.s[1] / 111320 * Math.PI / 180) : 1; return Math.hypot((a.s[0] - b.s[0]) * k, a.s[1] - b.s[1]) < CARRY; };
const ears = (q, K) => { const L = [], buddy = q.crew ? mate(q) : null; for (const o of q.room.p.values()) if (o !== q && o.vo && (o === buddy || (K ? o.id === K || o.ch === K : !o.ch && near(craft(q), craft(o))))) L.push(o); return L; };
function voice(q, m, now) {
  if (m.t === 'ch') { q.ch = Number.isInteger(m.c) && (m.c === q.id || q.room.p.has(m.c)) ? m.c : 0; return; }
  if (m.t === 'y') { q.vo = !!m.on; return tell(q.room, { t: 'y', id: q.id, on: q.vo ? 1 : 0 }, q); }
  if (!q.vo || !Array.isArray(m.a) || m.a.length > 4 || !m.a.every(x => typeof x === 'string' && B64.test(x))) return;
  const T = q.room.talk; for (const [id, t] of T) if (now - t > 500) T.delete(id); if (!T.has(q.id) && T.size >= TALKERS) { if (now - (q.busyAt || 0) > 1500) { q.busyAt = now; q.w.send({ t: 'vb' }); } return; } m.e ? T.delete(q.id) : T.set(q.id, now);
  const priv = m.c && q.crew, K = q.ch || 0, f = JSON.stringify({ t: 'v', id: q.id, k: K, c: priv ? 1 : 0, a: m.a, e: m.e ? 1 : 0 }); if (priv) { const o = mate(q); if (o.vo) o.w.send(f); } else for (const o of ears(q, K)) o.w.send(f);
}

// Shared cockpit: h = host (owns the aircraft), g = guest, f = whoever is flying. Only the flying pilot's cockpit data is relayed.
const OPS = ['flapsDown', 'flapsUp', 'parkBrake', 'landing', 'apToggle', 'apHdg', 'apNav', 'apApr', 'apAlt', 'navNext', 'gear', 'speedbrake', 'apSpd', 'spdUp', 'spdDn', 'fms'], crewMsg = c => ({ t: 'b', h: c.h.id, g: c.g.id, f: c.f.id }), mate = q => q.crew.h === q ? q.crew.g : q.crew.h;
const unlink = q => { const c = q.crew; if (!c) return; if (c.h.room.sky) for (const x of [c.g, c.h]) c.h.room.sky.renew(x.id); c.h.crew = c.g.crew = null; tell(c.h.room, { t: 'e', h: c.h.id, g: c.g.id }); };
const cockpit = d => Array.isArray(d) && d.length >= 30 && d.length <= 60 && d.every(x => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e13);
function crewIn(q, m, now) {
  const r = q.room, other = Number.isInteger(m.to) ? r.p.get(m.to) : null;
  if (m.t === 'q') { if (!other || other === q || q.crew || now - (q.askAt || 0) < 2000) return; if (other.crew) return q.w.send({ t: 'n', id: other.id, busy: 1 }); q.ask = other.id; q.askAt = now; other.w.send({ t: 'q', id: q.id, n: q.n }); }
  else if (m.t === 'a') { if (!other || other.ask !== q.id || now - other.askAt > 60000) return; other.ask = 0; if (!m.ok || q.crew || other.crew) return other.w.send({ t: 'n', id: q.id }); q.crew = other.crew = { h: q, g: other, f: q }; if (r.sky) { r.sky.leave(other.id); r.sky.renew(q.id); } tell(r, crewMsg(q.crew)); }
  else if (!q.crew) return;
  else if (m.t === 'k') { if (m.f === q.crew.h.id) q.crew.f = q.crew.h; else if (m.f === q.crew.g.id) q.crew.f = q.crew.g; else return; tell(r, crewMsg(q.crew)); }
  else if (m.t === 'c') { if (q.crew.f === q && cockpit(m.d)) mate(q).w.send({ t: 'c', d: m.d }); }
  else if (m.t === 'o') { if (q.crew.f !== q && OPS.includes(m.a)) mate(q).w.send({ t: 'o', a: m.a }); }
  else if (m.t === 'u') unlink(q);
}

function join(q, m) {
  if (q.room) return; q.n = cleanName(m.n); q.c = Math.round(num(m.c, 0, 7, 0)); q.p = PLANES.includes(m.p) ? m.p : 'c172'; q.a = cleanAir(m.a); q.ver = m.v === 2 ? 2 : 1; q.sk = q.ver === 2 && m.k !== 0; const e = cleanEnv(m.e); if (q.ver < 2) e.map = 'halden'; if (!cleanRoom(m.r) && e.map === 'canada') { e.live = 1; e.wx = 'live'; } /* the public sky is the real one */ const r = findRoom(cleanRoom(m.r), e.map, q.ver); if (r.p.size >= ROOM_MAX) { q.w.send({ t: 'x', m: 'full' }); return q.w.close(1000, 'full'); }
  if (!r.env) { r.env = e; r.born = Date.now(); } q.room = r; q.ch = 0; { const used = new Set([...r.p.values()].map(x => x.slot)); q.slot = 0; while (used.has(q.slot)) q.slot++; } q.w.send({ t: 'i', v: 2, sky: skies.ready() ? 1 : 0, id: q.id, s: q.slot, room: r.label, env: r.env, age: (Date.now() - r.born) / 1000, now: Date.now(), p: [...r.p.values()].map(pub), b: [...new Set([...r.p.values()].map(x => x.crew).filter(Boolean))].map(crewMsg) }); tell(r, { t: 'j', ...pub(q) }); r.p.set(q.id, q);
}
function leave(q) { conns--; const c = (ips.get(q.ip) || 1) - 1; c ? ips.set(q.ip, c) : ips.delete(q.ip); const r = q.room; if (!r) return; unlink(q); r.p.delete(q.id); for (const o of r.p.values()) if (o.ch === q.id) o.ch = 0; if (r.sky) { r.sky.leave(q.id); if (!r.p.size) skies.close(r.sky); } if (r.p.size) tell(r, { t: 'l', id: q.id }); else rooms.delete(r.key); }

const who = q => String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',')[0].trim().slice(0, 64);
const srv = http.createServer((q, s) => { if (q.method === 'POST' || q.method === 'OPTIONS') return void breakup.handle(q, s, who(q)).then(done => done || course.handle(q, s, who(q), rooms)).then(done => done || live.handle(q, s, who(q))).then(done => done || accounts.handle(q, s, who(q))).then(done => done || speech.handle(q, s, who(q))).then(done => { if (!done) { s.writeHead(404); s.end(); } }).catch(() => { try { s.destroy(); } catch (e) { } }); const ok = q.method === 'GET' && ['/', '/status'].includes(q.url.split('?')[0]); let n = 0; for (const r of rooms.values()) n += r.p.size; let open = 0, ai = 0; for (const r of rooms.values()) if (r.sky) ai += r.sky.count; for (const [k, r] of rooms) if (k[0] === 'O') open += r.p.size; s.writeHead(ok ? 200 : 404, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); s.end(ok ? JSON.stringify({ ok: true, pilots: n, public: open, sky: skies.ready() ? 1 : 0, speech: speech.on() ? 1 : 0, crash: breakup.ready() ? 1 : 0, course: course.ready() ? 1 : 0, traffic: ai }) : '{}'); });
srv.on('upgrade', (req, sock) => {
  sock.on('error', () => { }); const ip = String(req.headers['x-forwarded-for'] || sock.remoteAddress).split(',')[0].trim().slice(0, 64); if (req.url.split('?')[0] !== '/ws' || conns >= CONN_MAX || (ips.get(ip) || 0) >= IP_MAX) return sock.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
  const w = ws.accept(req, sock); if (!w) return; conns++; ips.set(ip, (ips.get(ip) || 0) + 1); const q = { id: nextId++, w, ip, room: null, s: null, at: 0, sent: 0, tok: 90, tt: Date.now() }; const greet = setTimeout(() => { if (!q.room) w.close(1008, 'no hello'); }, 10000);
  w.onclose = () => { clearTimeout(greet); all.delete(q); leave(q); }; all.add(q);
  w.onmessage = txt => { const now = Date.now(); q.tok = Math.min(90, q.tok + (now - q.tt) * .075); q.tt = now; if (--q.tok < 0) return w.close(1008, 'too fast'); let m; try { m = JSON.parse(txt); } catch { return w.close(1007, 'bad json'); } if (!m || typeof m !== 'object') return; if (m.t === 'z') return w.close(1000, 'bye'); if (m.t === 'h') join(q, m); else if (m.t === 's' && q.room) { const d = cleanState(m.d, q.room.env.map === 'canada'); if (d) { q.s = d; q.at = now; } } else if (m.t === 'p' && q.room && PLANES.includes(m.p) && m.p !== q.p) { q.p = m.p; if (m.a !== undefined) q.a = cleanAir(m.a); tell(q.room, { t: 'j', ...pub(q) }, q); } else if (m.t === 'p' && q.room && m.p === q.p && m.a !== undefined && cleanAir(m.a) !== q.a) { q.a = cleanAir(m.a); tell(q.room, { t: 'j', ...pub(q) }, q); } else if (q.room && (m.t === 'g' || m.t === 'd')) skyIn(q, m, now); else if (q.room && m.t === 'bk') crash(q, m, now); else if (q.room && (m.t === 'v' || m.t === 'y' || m.t === 'ch')) voice(q, m, now); else if (m.t === 'pk' && q.crew && Array.isArray(m.d) && m.d.length <= 6 && m.d.every(x => Number.isInteger(x) && Math.abs(x) < 1e6)) mate(q).w.send({ t: 'pk', d: m.d }); else if (q.room && 'qakcou'.includes(m.t)) crewIn(q, m, now); };
});
const all = new Set(); // every open connection
setInterval(() => { const now = Date.now(); for (const r of rooms.values()) { if (r.p.size < 2) continue; contacts(r, now); const L = []; for (const q of r.p.values()) if (q.s && q.at > q.sent) L.push(q); if (!L.length) continue; const str = new Map(L.map(q => [q.id, JSON.stringify([q.id, q.at, ...q.s])])); for (const q of L) q.sent = q.at; for (const to of r.p.values()) { const parts = []; for (const [id, s] of str) if (id !== to.id) parts.push(s); if (parts.length) to.w.send('{"t":"w","p":[' + parts.join() + ']}'); } } }, TICK);
// Controllers and traffic, five times a second. If the machine cannot keep up, the steps get longer instead of piling up
let skyAt = Date.now(), cost = 0, skip = 0; setInterval(() => { if (skip > 0) return void skip--; const t0 = Date.now(), dt = Math.min(1.5, (t0 - skyAt) / 1000); skyAt = t0; for (const r of rooms.values()) { if (![...r.p.values()].some(q => q.sk)) continue; const s = sky(r); if (!s) continue; for (const q of r.p.values()) { const me = craft(q), fly = q.crew ? q.crew.f : q; if (me !== q || !fly.s || t0 - fly.at > 8000) continue; s.player(q.id, { ...skies.fromState(fly.s, r.env), type: q.p, air: q.a, name: q.n }); if (q.inf) { s.info(q.id, q.inf); q.inf = null; } } s.tick(dt); } cost = cost * .9 + (Date.now() - t0) * .1; if (cost > 45) skip = Math.min(4, Math.floor(cost / 45)); }, 200);
setInterval(() => { for (const q of all) { if (!q.w.alive) { q.w.end(); continue; } q.w.alive = false; q.w.ping(); } }, 12000);
const stop = () => { for (const q of all) q.w.close(1001, 'restart'); srv.close(); const end = () => process.exit(0); setTimeout(end, 25000); Promise.all([accounts.close().catch(() => 0), new Promise(r => setTimeout(r, 800))]).then(end); }; process.on('SIGTERM', stop); process.on('SIGINT', stop);
srv.listen(PORT, () => console.log('listening on ' + PORT));
